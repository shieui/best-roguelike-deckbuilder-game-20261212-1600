// main.js — Emberwick's keeper of state: the run, the turn flow, and every
// screen. Cards, creatures, the chart, combat arithmetic, art and sound live
// in their own modules; this file wires them into a game.
//
// You are the candle-keeper of a lighthouse the sea has moved into. Climb
// eight floors of branching rooms, build a deck of flame and tide, and relight
// the lamp room — or go out, like every keeper before you.

import { makeRng } from './random.js';
import {
  CARD_BY_ID, cardName, cardStats, makeCard, needsTarget,
  rarityWeight, rewardPool, shopPrice, startingDeck,
} from './cards.js';
import { encounterFor, rollIntent, spawnEnemy } from './enemies.js';
import { FLOORS, NODE_TYPES, generateMap, reachableNodes } from './map.js';
import {
  POTION_BY_ID, POTIONS, RELICS, RELIC_BY_ID, applyDamage, gainBlock,
  hitDamage, smolderBurn, tickDownStatuses,
} from './combat.js';
import { cardHtml, enemyHtml, esc, keeperHtml, keeperSvg, mapHtml } from './render.js';
import { isMuted, setMuted, sfx } from './audio.js';
import { setupShot } from './shots.js';

const $screen = document.getElementById('screen');
const $topbar = document.getElementById('topbar');
const $overlay = document.getElementById('overlay');
const $fx = document.getElementById('fx-layer');
const $toast = document.getElementById('toast');
const params = new URLSearchParams(location.search);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let run = null;      // the whole climb: hp, gold, deck, relics, map
let screen = 'title';
let combat = null;   // the current fight, when screen === 'combat'
let reward = null;   // pending card choice after a fight
let shop = null;     // current shop stock
let eventState = null;
let overlayMode = null; // {kind:'deck'} | {kind:'pick', title, filter, onPick}
let toastTimer = null;

// ---------------------------------------------------------------- run setup
function newRun(seed) {
  const rng = makeRng(seed);
  run = {
    seed, rng,
    hp: 72, maxHp: 72, gold: 99,
    deck: startingDeck(),
    relics: [], potions: ['keeper-tonic'],
    map: generateMap(rng),
    currentId: null, traveled: new Set(),
    stats: { kills: 0, cardsPlayed: 0, goldEarned: 0, turns: 0, floorsClimbed: 0 },
  };
  combat = null; reward = null; shop = null; eventState = null;
  return run;
}

function currentFloor() {
  if (!run?.currentId) return 0;
  return run.map.byId[run.currentId].floor;
}

function hasRelic(id) {
  return run.relics.includes(id);
}

function grantRelic(id) {
  if (hasRelic(id)) return null;
  run.relics.push(id);
  if (id === 'salt-charm') {
    run.maxHp += 8;
    run.hp = Math.min(run.maxHp, run.hp + 8);
  }
  return RELIC_BY_ID[id];
}

function randomRelic() {
  const pool = RELICS.filter((r) => !hasRelic(r.id));
  return pool.length ? run.rng.pick(pool) : null;
}

function toast(text) {
  $toast.textContent = text;
  $toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $toast.hidden = true; }, 2600);
}

// ------------------------------------------------------------------- topbar
function renderTopbar() {
  if (!run || screen === 'title') {
    $topbar.innerHTML = '';
    return;
  }
  const hp = combat ? combat.player.hp : run.hp;
  const maxHp = combat ? combat.player.maxHp : run.maxHp;
  const floor = currentFloor();
  const relics = run.relics.map((id) => {
    const r = RELIC_BY_ID[id];
    return `<span class="relic-badge" title="${esc(r.name)} — ${esc(r.text)}">${r.icon}</span>`;
  }).join('');
  const potions = run.potions.map((id, i) => {
    const p = POTION_BY_ID[id];
    const usable = screen === 'combat' && combat && !combat.busy;
    return `<button class="potion-btn" data-potion="${i}" ${usable ? '' : 'disabled'}
      title="${esc(p.name)} — ${esc(p.text)}">${p.icon} ${esc(p.name)}</button>`;
  }).join('');
  $topbar.innerHTML = `
    <span class="tb-title">Emberwick</span>
    <span class="tb-item tb-hp" title="Health">♥ ${hp} / ${maxHp}</span>
    <span class="tb-item tb-gold" title="Gold">◉ ${run.gold}</span>
    <span class="tb-item" title="Floor">Floor ${Math.min(floor + 1, FLOORS + 1)} / ${FLOORS + 1}</span>
    <span class="relic-row">${relics}</span>
    ${potions}
    <span class="tb-spacer"></span>
    <button class="tb-btn" data-action="deck" title="View your deck (D)">Deck (${run.deck.length})</button>
    <button class="tb-btn" data-action="mute" title="Sound on/off (M)">${isMuted() ? '♪ off' : '♪ on'}</button>`;
}

// -------------------------------------------------------------------- title
function renderTitle() {
  const seed = params.get('seed') || run?.seed || 'emberwick';
  $screen.innerHTML = `
  <div class="title-screen">
    <div class="game-title">Emberwick</div>
    <div class="title-keeper">${keeperSvg()}</div>
    <p class="game-subtitle">The sea has moved into the lighthouse. You are its candle-keeper.
      Climb eight flooded floors, build a deck of flame and tide, and relight the lamp —
      reading every creature's intent before it strikes.</p>
    <div class="title-how">
      <div class="how-chip"><b>⚔ Read intents</b><br>Enemies show their next move. Block the big hits, kindle the rest.</div>
      <div class="how-chip"><b>♨ Build your deck</b><br>Win cards, relics and gold. Rest to heal — or to upgrade.</div>
      <div class="how-chip"><b>♜ Reach the lamp</b><br>Choose your road up the chart. The Drowned Beacon waits at the top.</div>
    </div>
    <button class="btn" data-action="start">Light the candle — begin the climb</button>
    <div class="seed-line">Seed <input id="seed-input" value="${esc(seed)}" maxlength="24">
      · same seed, same sea · keys 1–9 play cards, Space ends turn</div>
  </div>`;
}

// ---------------------------------------------------------------------- map
function renderMap() {
  const reachable = reachableNodes(run.map, run.currentId);
  const floor = currentFloor();
  $screen.innerHTML = `
  <div class="map-screen">
    <div class="screen-heading">The Flooded Lighthouse</div>
    <div class="screen-sub">${run.currentId
      ? `Floor ${floor + 1} cleared. The water is rising — choose the next lit room.`
      : 'Eight floors of dark water, then the lamp room. Choose where to begin.'}</div>
    <div class="map-wrap panel">${mapHtml(run.map, run.currentId, reachable, run.traveled)}</div>
    <div class="map-legend">
      ${Object.values(NODE_TYPES).map((t) => `<span>${t.icon} ${t.label}</span>`).join('')}
    </div>
  </div>`;
}

function enterNode(nodeId) {
  const node = run.map.byId[nodeId];
  if (!node || !reachableNodes(run.map, run.currentId).includes(nodeId)) return;
  run.currentId = nodeId;
  run.traveled.add(nodeId);
  node.visited = true;
  run.stats.floorsClimbed = Math.max(run.stats.floorsClimbed, node.floor + 1);
  sfx.click();
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(node.type, node.floor);
  } else if (node.type === 'shop') {
    openShop();
  } else if (node.type === 'rest') {
    screen = 'rest';
    render();
  } else if (node.type === 'event') {
    openEvent();
  }
}

// ------------------------------------------------------------------- combat
function startCombat(nodeType, floor) {
  const ids = encounterFor(nodeType, floor, run.rng);
  const enemies = ids.map((id) => spawnEnemy(id, run.rng, floor));
  for (const e of enemies) rollIntent(e, run.rng);
  combat = {
    nodeType, floor, enemies,
    player: {
      hp: run.hp, maxHp: run.maxHp, block: 0,
      kindled: 0, doused: 0, smolder: 0, bright: 0,
    },
    drawPile: run.rng.shuffle(run.deck.slice()),
    hand: [], discardPile: [], exhaustPile: [],
    energy: 3, maxEnergy: 3, turn: 0,
    powers: { blockEachTurn: 0, zapEachTurn: 0, drawEachTurn: 0 },
    selectedUid: null, busy: false, featherUsed: false,
    log: nodeType === 'boss'
      ? 'The Drowned Beacon turns its great eye toward you.'
      : nodeType === 'elite'
        ? 'Something old guards this landing. A relic glints behind it.'
        : 'Shapes move in the floodwater. Read their intents.',
  };
  if (hasRelic('wax-seal')) gainBlock(combat.player, 6);
  screen = 'combat';
  beginPlayerTurn(true);
  render();
}

function livingEnemies() {
  return combat.enemies.filter((e) => e.hp > 0);
}

function drawCards(n) {
  for (let i = 0; i < n; i++) {
    if (combat.hand.length >= 10) return;
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = run.rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      combat.log = 'The discard pile is shuffled back into the deck.';
    }
    combat.hand.push(combat.drawPile.pop());
    sfx.draw();
  }
}

function beginPlayerTurn(first = false) {
  const c = combat;
  c.turn++;
  run.stats.turns++;
  const burn = smolderBurn(c.player);
  if (burn) floatText(keeperEl(), `-${burn} Smolder`, 'float-status');
  c.player.block = first && hasRelic('wax-seal') ? c.player.block : 0;
  c.energy = c.maxEnergy + (first && hasRelic('storm-glass') ? 1 : 0);
  if (c.powers.blockEachTurn) gainBlock(c.player, c.powers.blockEachTurn);
  if (c.powers.zapEachTurn && livingEnemies().length) {
    const target = run.rng.pick(livingEnemies());
    damageEnemy(target, c.powers.zapEachTurn, null);
  }
  drawCards(5 + c.powers.drawEachTurn + (first && hasRelic('moth-lantern') ? 1 : 0));
  c.selectedUid = null;
}

function keeperEl() {
  return $screen.querySelector('[data-keeper]');
}
function enemyEl(enemy) {
  return $screen.querySelector(`[data-enemy-uid="${enemy.uid}"]`);
}

function floatText(el, text, cls = 'float-dmg') {
  if (!el) return;
  const stage = document.getElementById('stage').getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  const span = document.createElement('div');
  span.className = `float-text ${cls}`;
  span.textContent = text;
  span.style.left = `${rect.left - stage.left + rect.width / 2 + (Math.random() * 36 - 18)}px`;
  span.style.top = `${rect.top - stage.top + rect.height * 0.32}px`;
  $fx.appendChild(span);
  setTimeout(() => span.remove(), 1100);
}

function shakeEl(el, flash = true) {
  if (!el) return;
  el.classList.remove('shake', 'flash-red');
  void el.offsetWidth;
  el.classList.add('shake');
  if (flash) {
    el.classList.add('flash-red');
    setTimeout(() => el.classList.remove('flash-red'), 200);
  }
}

// Damage one enemy (already the attacker's numbers; statuses applied here).
function damageEnemy(enemy, base, attacker) {
  const amount = hitDamage(base, attacker, enemy);
  const { blocked, through, died } = applyDamage(enemy, amount);
  const el = enemyEl(enemy);
  if (through > 0) {
    floatText(el, `-${through}`, 'float-dmg');
    shakeEl(el);
    sfx.hit();
  } else if (blocked > 0) {
    floatText(el, 'Blocked', 'float-block');
    sfx.block();
  }
  if (died) {
    run.stats.kills++;
    combat.log = `${enemy.name} goes out like a snuffed candle.`;
  }
  if (enemy.tier === 'boss' && enemy.phase === 1 && enemy.hp > 0 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phase = 2;
    rollIntent(enemy, run.rng);
    combat.log = 'The Beacon cracks — seawater and fury pour out. It is enraged!';
    toast('The Drowned Beacon is enraged!');
    sfx.bell();
  }
  return through;
}

function damagePlayer(base, attacker) {
  const c = combat;
  if (hasRelic('gull-feather') && !c.featherUsed && base > 0) {
    c.featherUsed = true;
    floatText(keeperEl(), 'Feather!', 'float-block');
    combat.log = 'The Gull Feather turns the first blow aside.';
    return 0;
  }
  const amount = hitDamage(base, attacker, c.player);
  const { blocked, through } = applyDamage(c.player, amount);
  const el = keeperEl();
  if (through > 0) {
    floatText(el, `-${through}`, 'float-dmg');
    shakeEl(el);
    sfx.hurt();
  } else if (blocked > 0) {
    floatText(el, 'Blocked', 'float-block');
    sfx.block();
  }
  return through;
}

async function playCard(card, target) {
  const c = combat;
  const s = cardStats(card);
  if (c.busy || s.cost > c.energy) {
    if (s.cost > c.energy) { sfx.error(); toast('Not enough Energy.'); }
    return;
  }
  c.busy = true;
  c.energy -= s.cost;
  c.hand = c.hand.filter((h) => h.uid !== card.uid);
  c.selectedUid = null;
  run.stats.cardsPlayed++;
  sfx.playCard();
  combat.log = `You play ${cardName(card)}.`;
  render();

  const targets = s.aoe ? livingEnemies() : target ? [target] : [];
  if (s.dmg) {
    for (const t of targets) {
      for (let hit = 0; hit < (s.hits || 1); hit++) {
        if (t.hp <= 0) break;
        damageEnemy(t, s.dmg, c.player);
        render();
        await wait(210);
      }
    }
  }
  for (const t of targets) {
    if (t.hp <= 0) continue;
    if (s.kindled) { t.kindled += s.kindled; floatText(enemyEl(t), `Kindled ${t.kindled}`, 'float-status'); }
    if (s.doused) { t.doused += s.doused; floatText(enemyEl(t), `Doused ${t.doused}`, 'float-status'); }
    if (s.smolder) { t.smolder += s.smolder; floatText(enemyEl(t), `Smolder ${t.smolder}`, 'float-status'); }
  }
  if (s.allKindled) for (const t of livingEnemies()) t.kindled += s.allKindled;
  if (s.allDoused) for (const t of livingEnemies()) t.doused += s.allDoused;
  if (s.block) { gainBlock(c.player, s.block); floatText(keeperEl(), `+${s.block} Block`, 'float-block'); sfx.block(); }
  if (s.heal) {
    c.player.hp = Math.min(c.player.maxHp, c.player.hp + s.heal);
    floatText(keeperEl(), `+${s.heal} HP`, 'float-heal');
  }
  if (s.bright) { c.player.bright += s.bright; floatText(keeperEl(), `Bright ${c.player.bright}`, 'float-status'); sfx.buff(); }
  if (s.energy) c.energy += s.energy;
  if (s.energyIfKindled && target && target.kindled > 0) c.energy += s.energyIfKindled;
  if (s.power) {
    for (const [k, v] of Object.entries(s.power)) c.powers[k] += v;
    floatText(keeperEl(), cardName(card), 'float-status');
    sfx.buff();
  }
  if (s.draw) drawCards(s.draw);

  if (s.type === 'Power' || s.exhaust) c.exhaustPile.push(card);
  else c.discardPile.push(card);

  c.busy = false;
  render();
  checkCombatEnd();
}

function clickHandCard(card) {
  const c = combat;
  if (!c || c.busy) return;
  const s = cardStats(card);
  if (s.cost > c.energy) { sfx.error(); toast('Not enough Energy for that card.'); return; }
  if (needsTarget(card) && livingEnemies().length > 1) {
    c.selectedUid = c.selectedUid === card.uid ? null : card.uid;
    sfx.click();
    render();
    return;
  }
  playCard(card, livingEnemies()[0] || null);
}

async function endTurn() {
  const c = combat;
  if (!c || c.busy) return;
  c.busy = true;
  c.selectedUid = null;
  c.discardPile.push(...c.hand);
  c.hand = [];
  tickDownStatuses(c.player);
  combat.log = 'The creatures move…';
  render();
  await wait(420);

  for (const enemy of livingEnemies()) {
    if (c.player.hp <= 0) break;
    enemy.block = 0;
    const burn = smolderBurn(enemy);
    if (burn) {
      floatText(enemyEl(enemy), `-${burn} Smolder`, 'float-status');
      render();
      await wait(360);
      if (enemy.hp <= 0) { run.stats.kills++; continue; }
    }
    const it = enemy.intent;
    if (it) {
      if (it.kind === 'attack') {
        for (let hit = 0; hit < (it.hits || 1); hit++) {
          damagePlayer(it.amt, enemy);
          if (it.smolder) c.player.smolder += it.smolder;
          render();
          await wait(300);
          if (c.player.hp <= 0) break;
        }
      } else if (it.kind === 'defend') {
        gainBlock(enemy, it.amt);
        floatText(enemyEl(enemy), `+${it.amt} Block`, 'float-block');
        sfx.block();
      } else if (it.kind === 'buff') {
        enemy.bright += it.bright;
        floatText(enemyEl(enemy), `Bright ${enemy.bright}`, 'float-status');
        sfx.buff();
      } else if (it.kind === 'debuff') {
        if (it.doused) c.player.doused += it.doused;
        if (it.smolder) c.player.smolder += it.smolder;
        floatText(keeperEl(), it.doused ? `Doused ${c.player.doused}` : `Smolder ${c.player.smolder}`, 'float-status');
        sfx.hurt();
      } else if (it.kind === 'summon') {
        const moth = spawnEnemy(it.id, run.rng, c.floor);
        rollIntent(moth, run.rng);
        c.enemies.push(moth);
        combat.log = 'A Lantern Moth spirals down to the Beacon\'s light.';
        sfx.buff();
      }
    }
    tickDownStatuses(enemy);
    if (enemy.hp > 0) rollIntent(enemy, run.rng);
    render();
    await wait(340);
  }

  c.busy = false;
  if (checkCombatEnd()) return;
  beginPlayerTurn();
  combat.log = `Turn ${c.turn}. The flame steadies — your move.`;
  render();
  checkCombatEnd();
}

function checkCombatEnd() {
  const c = combat;
  if (!c) return false;
  if (c.player.hp <= 0) {
    run.hp = 0;
    screen = 'lose';
    combat = null;
    sfx.defeat();
    render();
    return true;
  }
  if (livingEnemies().length === 0) {
    run.hp = c.player.hp;
    const wasBoss = c.nodeType === 'boss';
    const wasElite = c.nodeType === 'elite';
    combat = null;
    if (hasRelic('ember-heart') && !wasBoss) {
      run.hp = Math.min(run.maxHp, run.hp + 3);
    }
    if (wasBoss) {
      screen = 'win';
      sfx.bell();
      setTimeout(() => sfx.victory(), 350);
      render();
      return true;
    }
    let gold = wasElite ? run.rng.int(38, 55) : run.rng.int(14, 26);
    if (hasRelic('tide-pearl')) gold = Math.round(gold * 1.25);
    run.gold += gold;
    run.stats.goldEarned += gold;
    const choices = run.rng.sample(rewardPool(), 3, (card) => rarityWeight(card, c.floor))
      .map((def) => makeCard(def.id));
    let relic = null;
    if (wasElite) {
      const found = randomRelic();
      if (found) relic = grantRelic(found.id);
    }
    let potion = null;
    if (run.potions.length < 3 && run.rng.chance(0.35)) {
      potion = run.rng.pick(POTIONS);
      run.potions.push(potion.id);
    }
    reward = { cards: choices, gold, relic, potion, elite: wasElite };
    screen = 'reward';
    sfx.victory();
    setTimeout(() => sfx.coin(), 300);
    render();
    return true;
  }
  return false;
}

function usePotion(index) {
  const c = combat;
  if (!c || c.busy || screen !== 'combat') return;
  const id = run.potions[index];
  if (!id) return;
  run.potions.splice(index, 1);
  sfx.playCard();
  if (id === 'ember-draught') {
    for (const t of livingEnemies()) damageEnemy(t, 12, null);
    combat.log = 'The draught bursts in a sheet of flame.';
  } else if (id === 'keeper-tonic') {
    c.player.hp = Math.min(c.player.maxHp, c.player.hp + 14);
    floatText(keeperEl(), '+14 HP', 'float-heal');
    combat.log = 'Warmth spreads through your hands.';
  } else if (id === 'spark-oil') {
    c.energy += 2;
    drawCards(1);
    combat.log = 'The lamp flares — energy and ideas.';
  }
  render();
  checkCombatEnd();
}

function renderCombat() {
  const c = combat;
  const selected = c.hand.find((h) => h.uid === c.selectedUid);
  const mid = (c.hand.length - 1) / 2;
  const hand = c.hand.map((card, i) => {
    const s = cardStats(card);
    const rot = (i - mid) * 3.6;
    const lift = Math.abs(i - mid) * 4;
    return `<div class="hand-slot" style="transform:rotate(${rot}deg) translateY(${lift}px)">
      ${cardHtml(card, {
        playable: s.cost <= c.energy && !c.busy,
        selected: card.uid === c.selectedUid,
        keyHint: i < 9 ? String(i + 1) : '',
      })}</div>`;
  }).join('');
  $screen.innerHTML = `
  <div class="combat-screen">
    <div class="combat-log">${esc(c.log)}</div>
    ${selected ? `<div class="target-banner">Choose a target for ${esc(cardName(selected))} — or press Esc</div>` : ''}
    <div class="arena">
      ${keeperHtml(c.player)}
      <div class="enemies">
        ${c.enemies.map((e) => enemyHtml(e, {
          targetable: Boolean(selected) && e.hp > 0,
          dead: e.hp <= 0,
        })).join('')}
      </div>
    </div>
    <div class="hand-zone">
      <div class="turn-label">Turn ${c.turn} · ${c.nodeType === 'boss' ? 'The Lamp Room' : `Floor ${c.floor + 1}`}</div>
      <div class="pile pile-draw" title="Draw pile — your deck">
        <div class="pile-icon">▤</div><div class="pile-count">${c.drawPile.length}</div>
        <div class="pile-label">Deck</div>
      </div>
      <div class="energy-orb" title="Energy — spend it to play cards">
        <div class="energy-num">${c.energy}</div><div class="energy-label">ENERGY</div>
      </div>
      <div class="hand">${hand || '<div class="screen-sub">No cards in hand.</div>'}</div>
      <button class="btn end-turn" data-action="end-turn" ${c.busy ? 'disabled' : ''}>End Turn ▸</button>
      <div class="pile pile-discard" title="Discard pile">
        <div class="pile-icon">▦</div><div class="pile-count">${c.discardPile.length}</div>
        <div class="pile-label">Discard</div>
      </div>
    </div>
  </div>`;
}

// ------------------------------------------------------------------- reward
function renderReward() {
  $screen.innerHTML = `
  <div class="choice-screen">
    <div class="screen-heading">${reward.elite ? 'The landing is yours' : 'The water settles'}</div>
    <div class="reward-gold">◉ +${reward.gold} gold${reward.relic ? ` · Relic: ${reward.relic.icon} ${esc(reward.relic.name)} — ${esc(reward.relic.text)}` : ''}${reward.potion ? ` · Potion: ${reward.potion.icon} ${esc(reward.potion.name)}` : ''}</div>
    <div class="screen-sub">Choose a card for your deck, keeper.</div>
    <div class="choice-row">
      ${reward.cards.map((card) => cardHtml(card)).join('')}
    </div>
    <div class="choice-actions">
      <button class="btn ghost" data-action="skip-reward">Skip — keep the deck lean</button>
    </div>
  </div>`;
}

// --------------------------------------------------------------------- shop
function openShop() {
  const discount = hasRelic('brass-key') ? 0.8 : 1;
  const stock = run.rng.sample(rewardPool(), 4, (card) => rarityWeight(card, currentFloor()))
    .map((def) => ({
      card: makeCard(def.id),
      price: Math.round(shopPrice(def, run.rng) * discount),
      sold: false,
    }));
  const relicDef = randomRelic();
  shop = {
    stock,
    relic: relicDef ? { def: relicDef, price: Math.round(150 * discount), sold: false } : null,
    healPrice: Math.round(50 * discount),
    removePrice: Math.round(75 * discount),
    healed: false,
    removed: false,
  };
  screen = 'shop';
  render();
}

function renderShop() {
  $screen.innerHTML = `
  <div class="choice-screen">
    <div class="screen-heading">◉ The Drowned Pedlar</div>
    <div class="screen-sub">“Dry goods, keeper, in a wet place. ◉ ${run.gold} in your purse, I see.”</div>
    <div class="shop-grid">
      ${shop.stock.map((item) => item.sold
        ? '<div class="card unplayable"><div class="card-name">Sold</div><div class="card-text">Gone to a drier home.</div></div>'
        : cardHtml(item.card, { price: item.price, playable: run.gold >= item.price })).join('')}
    </div>
    <div class="shop-services">
      ${shop.relic ? `<button class="service-btn" data-action="buy-relic" ${shop.relic.sold || run.gold < shop.relic.price ? 'disabled' : ''}>
        ${shop.relic.def.icon} <b>${esc(shop.relic.def.name)}</b> — ◉ ${shop.relic.price}<br>${esc(shop.relic.def.text)}</button>` : ''}
      <button class="service-btn" data-action="buy-heal" ${shop.healed || run.gold < shop.healPrice || run.hp >= run.maxHp ? 'disabled' : ''}>
        ✚ <b>Dry socks &amp; soup</b> — ◉ ${shop.healPrice}<br>Heal 25 HP.</button>
      <button class="service-btn" data-action="buy-remove" ${shop.removed || run.gold < shop.removePrice ? 'disabled' : ''}>
        ✂ <b>Burn a card</b> — ◉ ${shop.removePrice}<br>Remove one card from your deck.</button>
    </div>
    <div class="choice-actions">
      <button class="btn" data-action="leave-shop">Climb on ▸</button>
    </div>
  </div>`;
}

// --------------------------------------------------------------------- rest
function renderRest() {
  const heal = Math.floor(run.maxHp * 0.3);
  $screen.innerHTML = `
  <div class="choice-screen">
    <div class="screen-heading">✚ A Dry Landing</div>
    <div class="screen-sub">For once, the floor is above the water. Your candle burns steady here.</div>
    <div class="rest-figure">${keeperSvg()}</div>
    <div class="shop-services">
      <button class="service-btn" data-action="rest-heal" ${run.hp >= run.maxHp ? 'disabled' : ''}>
        ✚ <b>Rest</b><br>Heal ${heal} HP (now ${run.hp} / ${run.maxHp}).</button>
      <button class="service-btn" data-action="rest-upgrade">
        ♨ <b>Tend the flame</b><br>Upgrade one card in your deck, permanently.</button>
    </div>
  </div>`;
}

// -------------------------------------------------------------------- event
const EVENTS = [
  {
    id: 'singing-bottle',
    title: '? The Singing Bottle',
    text: 'A green bottle bobs against the stair, humming a tune you almost know. Something bright rattles inside it.',
    choices: [
      { label: 'Smash it open', hint: 'Gain 45 gold, but the glass bites: lose 6 HP.', apply() {
        run.gold += 45; run.stats.goldEarned += 45; run.hp = Math.max(1, run.hp - 6);
        return 'Coins spill out with the song. Your palm stings, but your purse sings louder.';
      } },
      { label: 'Listen, then let it drift', hint: 'Heal 10 HP.', apply() {
        run.hp = Math.min(run.maxHp, run.hp + 10);
        return 'The tune is an old keeper\'s lullaby. You hum it up the stairs, steadier than before.';
      } },
    ],
  },
  {
    id: 'wax-shrine',
    title: '? Shrine of Old Keepers',
    text: 'A shelf of melted candles, each labelled with a name. One space is empty, and exactly your size.',
    choices: [
      { label: 'Leave a card as an offering', hint: 'Remove a card from your deck.', apply() {
        openPicker('Offer a card to the shrine', () => true, (card) => {
          run.deck = run.deck.filter((d) => d.uid !== card.uid);
          eventState.result = `The shrine takes ${cardName(card)}. The other flames bow, briefly.`;
          render();
        });
        return null;
      } },
      { label: 'Light a candle for luck', hint: 'Gain a random relic, lose 8 max HP.', apply() {
        const found = randomRelic();
        run.maxHp = Math.max(30, run.maxHp - 8);
        run.hp = Math.min(run.hp, run.maxHp);
        if (found) {
          const relic = grantRelic(found.id);
          return `A flame takes. You feel thinner, and luckier: ${relic.icon} ${relic.name} — ${relic.text}`;
        }
        return 'Every candle is already lit. The shrine has nothing left to give.';
      } },
    ],
  },
  {
    id: 'tide-pool',
    title: '? The Tide Pool Mirror',
    text: 'A still pool on the landing reflects the lamp room above — and you, older, holding a brighter flame.',
    choices: [
      { label: 'Touch the reflection', hint: 'Upgrade a random card.', apply() {
        const pool = run.deck.filter((d) => !d.upgraded);
        if (!pool.length) return 'The reflection only shrugs. Your deck is already bright.';
        const card = run.rng.pick(pool);
        card.upgraded = true;
        return `Ripples run up your arm. ${cardName(card)} burns hotter now.`;
      } },
      { label: 'Drink deep', hint: 'Gain a potion and 20 gold.', apply() {
        if (run.potions.length < 3) run.potions.push(run.rng.pick(POTIONS).id);
        run.gold += 20; run.stats.goldEarned += 20;
        return 'It tastes of salt, honey, and somebody else\'s memories. Your pack feels heavier.';
      } },
    ],
  },
];

function openEvent() {
  eventState = { event: run.rng.pick(EVENTS), result: null };
  screen = 'event';
  render();
}

function renderEvent() {
  const { event, result } = eventState;
  $screen.innerHTML = `
  <div class="choice-screen">
    <div class="event-panel panel">
      <div class="screen-heading">${esc(event.title)}</div>
      <p style="margin-top:14px">${esc(result || event.text)}</p>
      ${result
        ? '<div class="choice-actions" style="justify-content:center"><button class="btn" data-action="leave-event">Climb on ▸</button></div>'
        : `<div class="event-choices">${event.choices.map((choice, i) => `
            <button class="event-choice" data-event-choice="${i}">${esc(choice.label)}
              <small>${esc(choice.hint)}</small></button>`).join('')}</div>`}
    </div>
  </div>`;
}

// ------------------------------------------------------------------ endgame
function statsHtml() {
  const s = run.stats;
  return `<div class="stats-panel panel">
    <span>Floors climbed</span><b>${Math.min(s.floorsClimbed, FLOORS + 1)} / ${FLOORS + 1}</b>
    <span>Creatures snuffed</span><b>${s.kills}</b>
    <span>Cards played</span><b>${s.cardsPlayed}</b>
    <span>Turns taken</span><b>${s.turns}</b>
    <span>Gold earned</span><b>◉ ${s.goldEarned}</b>
    <span>Deck size</span><b>${run.deck.length} cards</b>
    <span>Relics carried</span><b>${run.relics.length}</b>
    <span>Seed</span><b>${esc(run.seed)}</b>
  </div>`;
}

function renderWin() {
  $screen.innerHTML = `
  <div class="end-screen">
    <div class="end-title">The Lamp Is Lit</div>
    <p class="end-story">The great lens turns. Light rolls out over the black water, and somewhere
      far below, ships change course. The sea will keep the stairs — but tonight, keeper, the
      lighthouse is yours.</p>
    ${statsHtml()}
    <button class="btn" data-action="restart">Climb again — new sea</button>
  </div>`;
}

function renderLose() {
  $screen.innerHTML = `
  <div class="end-screen">
    <div class="end-title lose">The Flame Goes Out</div>
    <p class="end-story">The water closes over the stair where you fell. On a shelf below,
      a new candle appears, labelled with your name. The next keeper will find it.</p>
    ${statsHtml()}
    <button class="btn" data-action="restart">Light another candle</button>
  </div>`;
}

// ------------------------------------------------------------------ overlay
function openPicker(title, filter, onPick) {
  overlayMode = { kind: 'pick', title, filter, onPick };
  renderOverlay();
}
function openDeck() {
  overlayMode = { kind: 'deck' };
  renderOverlay();
}
function closeOverlay() {
  overlayMode = null;
  $overlay.hidden = true;
  $overlay.innerHTML = '';
}
function renderOverlay() {
  if (!overlayMode || !run) return closeOverlay();
  const sorted = run.deck.slice().sort((a, b) =>
    CARD_BY_ID[a.id].name.localeCompare(CARD_BY_ID[b.id].name));
  const cards = overlayMode.kind === 'pick' ? sorted.filter(overlayMode.filter) : sorted;
  $overlay.innerHTML = `
  <div class="overlay-panel panel">
    <div class="overlay-head">
      <div class="overlay-title">${overlayMode.kind === 'pick' ? esc(overlayMode.title) : `Your Deck — ${run.deck.length} cards`}</div>
      <button class="tb-btn" data-action="close-overlay">Close ✕</button>
    </div>
    <div class="deck-grid">
      ${cards.map((card) => `<div class="${overlayMode.kind === 'pick' ? 'pick-wrap' : ''}" data-pick-uid="${card.uid}">
        ${cardHtml(card, { small: true })}</div>`).join('') || '<p class="screen-sub">Nothing here.</p>'}
    </div>
  </div>`;
  $overlay.hidden = false;
}

// ------------------------------------------------------------------- render
function render() {
  renderTopbar();
  ({
    title: renderTitle, map: renderMap, combat: renderCombat, reward: renderReward,
    shop: renderShop, rest: renderRest, event: renderEvent, win: renderWin, lose: renderLose,
  })[screen]();
  if (overlayMode) renderOverlay();
}

function backToMap() {
  combat = null; reward = null; shop = null; eventState = null;
  screen = 'map';
  render();
}

// -------------------------------------------------------------------- input
$screen.addEventListener('click', (event) => {
  const nodeEl = event.target.closest('[data-node-id]');
  if (nodeEl && screen === 'map') { enterNode(nodeEl.dataset.nodeId); return; }

  const cardEl = event.target.closest('[data-card-uid]');
  if (cardEl) {
    const uid = Number(cardEl.dataset.cardUid);
    if (screen === 'combat') {
      const card = combat.hand.find((h) => h.uid === uid);
      if (card) clickHandCard(card);
      return;
    }
    if (screen === 'reward') {
      const card = reward.cards.find((h) => h.uid === uid);
      if (card) {
        run.deck.push(card);
        toast(`${cardName(card)} added to your deck.`);
        sfx.coin();
        backToMap();
      }
      return;
    }
    if (screen === 'shop') {
      const item = shop.stock.find((h) => h.card.uid === uid);
      if (item && !item.sold) {
        if (run.gold < item.price) { sfx.error(); toast('Not enough gold.'); return; }
        run.gold -= item.price;
        item.sold = true;
        run.deck.push(item.card);
        toast(`${cardName(item.card)} added to your deck.`);
        sfx.coin();
        render();
      }
      return;
    }
  }

  const enemyTarget = event.target.closest('[data-enemy-uid]');
  if (enemyTarget && screen === 'combat' && combat.selectedUid) {
    const card = combat.hand.find((h) => h.uid === combat.selectedUid);
    const enemy = combat.enemies.find((e) => e.uid === Number(enemyTarget.dataset.enemyUid));
    if (card && enemy && enemy.hp > 0) playCard(card, enemy);
    return;
  }

  const choiceEl = event.target.closest('[data-event-choice]');
  if (choiceEl && screen === 'event' && !eventState.result) {
    const choice = eventState.event.choices[Number(choiceEl.dataset.eventChoice)];
    const result = choice.apply();
    if (result) eventState.result = result;
    sfx.click();
    render();
    return;
  }

  const actionEl = event.target.closest('[data-action]');
  if (actionEl) handleAction(actionEl.dataset.action);
});

$topbar.addEventListener('click', (event) => {
  const potionEl = event.target.closest('[data-potion]');
  if (potionEl) { usePotion(Number(potionEl.dataset.potion)); return; }
  const actionEl = event.target.closest('[data-action]');
  if (actionEl) handleAction(actionEl.dataset.action);
});

$overlay.addEventListener('click', (event) => {
  if (event.target === $overlay) { closeOverlay(); return; }
  const actionEl = event.target.closest('[data-action]');
  if (actionEl) { handleAction(actionEl.dataset.action); return; }
  const pickEl = event.target.closest('[data-pick-uid]');
  if (pickEl && overlayMode?.kind === 'pick') {
    const card = run.deck.find((d) => d.uid === Number(pickEl.dataset.pickUid));
    const { onPick } = overlayMode;
    closeOverlay();
    if (card) onPick(card);
  }
});

function handleAction(action) {
  switch (action) {
    case 'start': {
      const seed = document.getElementById('seed-input')?.value.trim() || 'emberwick';
      newRun(seed);
      screen = 'map';
      sfx.bell();
      render();
      break;
    }
    case 'restart': {
      newRun(`sea-${Math.floor(Math.random() * 89999 + 10000)}`);
      screen = 'map';
      sfx.bell();
      render();
      break;
    }
    case 'end-turn': endTurn(); break;
    case 'skip-reward': backToMap(); break;
    case 'leave-shop': case 'leave-event': backToMap(); break;
    case 'deck': if (run) { sfx.click(); openDeck(); } break;
    case 'close-overlay': closeOverlay(); break;
    case 'mute': setMuted(!isMuted()); renderTopbar(); break;
    case 'buy-relic': {
      if (shop.relic && !shop.relic.sold && run.gold >= shop.relic.price) {
        run.gold -= shop.relic.price;
        shop.relic.sold = true;
        const relic = grantRelic(shop.relic.def.id);
        toast(`${relic.icon} ${relic.name} — ${relic.text}`);
        sfx.coin();
        render();
      }
      break;
    }
    case 'buy-heal': {
      if (!shop.healed && run.gold >= shop.healPrice) {
        run.gold -= shop.healPrice;
        shop.healed = true;
        run.hp = Math.min(run.maxHp, run.hp + 25);
        toast('Soup, dry socks, and a moment of peace. +25 HP.');
        sfx.buff();
        render();
      }
      break;
    }
    case 'buy-remove': {
      if (!shop.removed && run.gold >= shop.removePrice) {
        openPicker('Burn one card from your deck', () => true, (card) => {
          run.gold -= shop.removePrice;
          shop.removed = true;
          run.deck = run.deck.filter((d) => d.uid !== card.uid);
          toast(`${cardName(card)} curls into ash.`);
          sfx.hit();
          render();
        });
      }
      break;
    }
    case 'rest-heal': {
      const heal = Math.floor(run.maxHp * 0.3);
      run.hp = Math.min(run.maxHp, run.hp + heal);
      toast(`You rest. +${heal} HP.`);
      sfx.buff();
      backToMap();
      break;
    }
    case 'rest-upgrade': {
      openPicker('Upgrade a card', (card) => !card.upgraded, (card) => {
        card.upgraded = true;
        toast(`${cardName(card)} — the flame takes.`);
        sfx.buff();
        backToMap();
      });
      break;
    }
    default: break;
  }
}

document.addEventListener('keydown', (event) => {
  if (event.target.tagName === 'INPUT') {
    if (event.key === 'Enter' && screen === 'title') handleAction('start');
    return;
  }
  if (event.key === 'Escape') {
    if (overlayMode) closeOverlay();
    else if (combat?.selectedUid) { combat.selectedUid = null; render(); }
    return;
  }
  if (event.key === 'm' || event.key === 'M') { handleAction('mute'); return; }
  if ((event.key === 'd' || event.key === 'D') && run && screen !== 'title') {
    if (overlayMode) closeOverlay(); else openDeck();
    return;
  }
  if (screen === 'title' && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    handleAction('start');
    return;
  }
  if (screen !== 'combat' || !combat || combat.busy) return;
  if (event.key === ' ' || event.key === 'Enter') {
    event.preventDefault();
    endTurn();
    return;
  }
  const n = Number(event.key);
  if (n >= 1 && n <= 9 && combat.hand[n - 1]) clickHandCard(combat.hand[n - 1]);
});

// Ambient embers drifting up through the scene.
(function seedEmbers() {
  const layer = document.getElementById('embers');
  const rng = makeRng('embers');
  for (let i = 0; i < 26; i++) {
    const dot = document.createElement('div');
    dot.className = 'ember-dot';
    const size = 2 + rng.next() * 3.5;
    dot.style.width = `${size}px`;
    dot.style.height = `${size}px`;
    dot.style.left = `${rng.next() * 100}%`;
    dot.style.bottom = `${rng.next() * 30}%`;
    dot.style.animationDuration = `${7 + rng.next() * 9}s`;
    dot.style.animationDelay = `${-rng.next() * 12}s`;
    layer.appendChild(dot);
  }
})();

// Screenshot showcase states (?shot=cover|map|reward|boss) live in shots.js;
// they drive the same state machine a player would, just further along.
const shotMode = params.get('shot');
if (shotMode) {
  setupShot(shotMode, {
    newRun, render, grantRelic, startCombat, makeCard,
    setScreen: (value) => { screen = value; },
    setReward: (value) => { reward = value; },
    getRun: () => run,
    getCombat: () => combat,
    enemies: { spawnEnemy, rollIntent },
    seed: params.get('seed') || 'emberwick',
  });
} else {
  render();
}
