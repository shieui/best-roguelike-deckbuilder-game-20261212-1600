// render.js — how everything looks: card faces, the keeper, the creatures,
// the chart. All art is inline SVG drawn here; the game loads no images.
import { RARITY, cardName, cardStats, cardText } from './cards.js';
import { intentHint, intentLabel } from './enemies.js';
import { statusChips } from './combat.js';
import { NODE_TYPES } from './map.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));

// ---- card art: one small emblem per card, drawn as paths in a 48 box ----
const ART = {
  flame: '<path d="M24 4c3 8 12 12 12 22a12 12 0 1 1-24 0c0-6 3-9 6-13 1 3 2 4 4 5-1-5 0-10 2-14z" fill="#ffb347"/><path d="M24 20c2 4 6 6 6 11a6 6 0 1 1-12 0c0-4 3-7 6-11z" fill="#ffe9a8"/>',
  spark: '<path d="M26 3 12 27h9l-3 18L34 20h-10z" fill="#ffd95e"/>',
  twin: '<path d="M17 8c2 6 8 9 8 16a8 8 0 1 1-16 0c0-5 3-8 8-16z" fill="#ff9a3d"/><path d="M33 8c2 6 8 9 8 16a8 8 0 1 1-16 0c0-5 3-8 8-16z" fill="#57c7d4" opacity=".9"/>',
  drop: '<path d="M24 4c6 10 12 16 12 24a12 12 0 1 1-24 0c0-8 6-14 12-24z" fill="#57c7d4"/><ellipse cx="19" cy="30" rx="3.5" ry="5" fill="#dff6ff" opacity=".8"/>',
  shield: '<path d="M24 4l16 6v12c0 11-7 18-16 22C15 40 8 33 8 22V10z" fill="#e8dcc0"/><path d="M24 9l11 4v9c0 8-5 13-11 16-6-3-11-8-11-16v-9z" fill="#c9a86a"/>',
  brand: '<circle cx="24" cy="24" r="15" fill="none" stroke="#ff7a4d" stroke-width="4"/><path d="M24 14v20M15 24h18" stroke="#ffb347" stroke-width="4" stroke-linecap="round"/>',
  wave: '<path d="M4 30c6-8 12-8 18 0s12 8 22 0v10c-10 8-16 8-22 0s-12-8-18 0z" fill="#2e8fa3"/><path d="M4 18c6-8 12-8 18 0s12 8 22 0" fill="none" stroke="#9fe3ef" stroke-width="4" stroke-linecap="round"/>',
  scissors: '<circle cx="15" cy="36" r="6" fill="none" stroke="#c8d6e2" stroke-width="3.5"/><circle cx="33" cy="36" r="6" fill="none" stroke="#c8d6e2" stroke-width="3.5"/><path d="M18 31 36 8M30 31 12 8" stroke="#e8f2fa" stroke-width="3.5" stroke-linecap="round"/>',
  flask: '<path d="M20 5h8v9l8 16a6 6 0 0 1-5 9H17a6 6 0 0 1-5-9l8-16z" fill="#bfe9f2" opacity=".85"/><path d="M16 28h16l4 8H12z" fill="#f2a541"/>',
  lantern: '<rect x="15" y="12" width="18" height="26" rx="3" fill="#3a4a5a"/><rect x="19" y="17" width="10" height="16" rx="2" fill="#ffd95e"/><path d="M18 12a6 6 0 0 1 12 0M24 38v5M14 43h20" stroke="#c9a86a" stroke-width="3.5" fill="none" stroke-linecap="round"/>',
  moth: '<ellipse cx="14" cy="20" rx="11" ry="7" fill="#d9c7a7" transform="rotate(-25 14 20)"/><ellipse cx="34" cy="20" rx="11" ry="7" fill="#d9c7a7" transform="rotate(25 34 20)"/><ellipse cx="24" cy="27" rx="4.5" ry="12" fill="#8a6f4d"/><circle cx="24" cy="13" r="4" fill="#6b543a"/><path d="M21 10C17 5 13 4 10 5M27 10c4-5 8-6 11-5" stroke="#8a6f4d" stroke-width="2.5" fill="none" stroke-linecap="round"/>',
  rain: '<path d="M14 8l-4 10M26 6l-4 10M38 8l-4 10M20 24l-4 10M32 24l-4 10M14 38l-3 7M28 38l-3 7" stroke="#ffb347" stroke-width="4" stroke-linecap="round"/>',
  flare: '<circle cx="24" cy="24" r="8" fill="#ffe9a8"/><path d="M24 3v9M24 36v9M3 24h9M36 24h9M9 9l6 6M33 33l6 6M39 9l-6 6M15 33l-6 6" stroke="#ffb347" stroke-width="4" stroke-linecap="round"/>',
  circle: '<circle cx="24" cy="24" r="17" fill="none" stroke="#f4ecd8" stroke-width="3.5" stroke-dasharray="5 4"/><path d="M24 15c2 5 7 7 7 12a7 7 0 1 1-14 0c0-4 3-6 7-12z" fill="#ffb347"/>',
  beacon: '<path d="M18 44l3-26h6l3 26z" fill="#e8dcc0"/><path d="M19 30h10M20 21h8" stroke="#c0392b" stroke-width="4"/><circle cx="24" cy="11" r="5" fill="#ffd95e"/><path d="M29 8l14-4M29 14l14 4M19 8 5 4M19 14 5 18" stroke="#ffe9a8" stroke-width="3" stroke-linecap="round" opacity=".8"/>',
  mirror: '<ellipse cx="24" cy="20" rx="13" ry="16" fill="#bfe9f2"/><ellipse cx="24" cy="20" rx="9" ry="12" fill="#e6f7fc"/><path d="M24 36v8M17 44h14" stroke="#c9a86a" stroke-width="4" stroke-linecap="round"/>',
  heart: '<path d="M24 42S7 30 7 18a9 9 0 0 1 17-4 9 9 0 0 1 17 4c0 12-17 24-17 24z" fill="#e2604d"/><path d="M24 14c1.5 3.5 5 5 5 9a5 5 0 1 1-10 0c0-3 2.5-5 5-9z" fill="#ffd95e"/>',
  current: '<path d="M6 16c10-7 22-7 32 0M6 28c10-7 22-7 32 0M6 40c10-7 22-7 32 0" fill="none" stroke="#57c7d4" stroke-width="4.5" stroke-linecap="round"/><path d="M34 8l8 8-8 8" fill="none" stroke="#9fe3ef" stroke-width="4" stroke-linecap="round"/>',
  pyre: '<path d="M10 42l28-8M38 42 10 34" stroke="#8a5a33" stroke-width="5" stroke-linecap="round"/><path d="M24 4c3 9 13 13 13 23a13 13 0 1 1-26 0c0-7 4-10 7-15 1 3 2 5 4 6-1-5 0-10 2-14z" fill="#ff8a3d"/>',
  sun: '<circle cx="24" cy="24" r="10" fill="#ffd95e"/><path d="M24 2v8M24 38v8M2 24h8M38 24h8M8 8l6 6M34 34l6 6M40 8l-6 6M14 34l-6 6" stroke="#f2b544" stroke-width="4" stroke-linecap="round"/>',
  storm: '<path d="M14 34a10 10 0 1 1 4-19 12 12 0 0 1 22 4 8 8 0 0 1-2 15z" fill="#5a6b7d"/><path d="M25 30 17 42h6l-3 7 10-13h-6z" fill="#ffd95e"/>',
  key: '<circle cx="16" cy="16" r="9" fill="none" stroke="#f2b544" stroke-width="5"/><path d="M22 22 40 40M33 33l7-7M28 28l6-6" stroke="#f2b544" stroke-width="5" stroke-linecap="round"/>',
};

export function cardArtSvg(art) {
  return `<svg viewBox="0 0 48 48" class="card-art-svg" aria-hidden="true">${ART[art] || ART.flame}</svg>`;
}

// A full card face. `opts`: playable, selected, price, keyHint, small.
export function cardHtml(card, opts = {}) {
  const s = cardStats(card);
  const rarity = RARITY[s.rarity];
  const cls = [
    'card', `type-${s.type.toLowerCase()}`, `rarity-${s.rarity}`,
    opts.playable === false ? 'unplayable' : '',
    opts.selected ? 'selected' : '',
    opts.small ? 'small' : '',
  ].join(' ');
  return `<div class="${cls}" data-card-uid="${card.uid}" style="--rarity:${rarity.color}"
      title="${esc(cardName(card))} — ${esc(cardText(card))}">
    <div class="card-cost" title="Energy cost">${s.cost}</div>
    ${opts.keyHint ? `<div class="card-key">${opts.keyHint}</div>` : ''}
    <div class="card-name">${esc(cardName(card))}</div>
    <div class="card-art">${cardArtSvg(s.art)}</div>
    <div class="card-type">${s.type} · ${rarity.label}</div>
    <div class="card-text">${esc(cardText(card))}</div>
    ${opts.price != null ? `<div class="card-price">◉ ${opts.price} gold</div>` : ''}
  </div>`;
}

// ---- figures: the keeper and the creatures, one SVG each ----
export function keeperSvg() {
  return `<svg viewBox="0 0 160 200" class="figure-svg" aria-label="The candle-keeper">
    <ellipse cx="80" cy="190" rx="46" ry="8" fill="#000" opacity=".35"/>
    <path d="M80 62c-26 0-38 30-40 66l-4 58h88l-4-58c-2-36-14-66-40-66z" fill="#274b5c"/>
    <path d="M80 62c-26 0-38 30-40 66l-1 16c12 8 26 12 41 12s29-4 41-12l-1-16c-2-36-14-66-40-66z" fill="#2f5a6e"/>
    <path d="M52 186l6-52h44l6 52z" fill="#1d3a47"/>
    <circle cx="80" cy="48" r="21" fill="#e8c39a"/>
    <path d="M55 44a25 25 0 0 1 50 0l4 14c-18-8-40-8-58 0z" fill="#c9a86a"/>
    <rect x="49" y="54" width="62" height="7" rx="3.5" fill="#a8874f"/>
    <circle cx="72" cy="50" r="2.6" fill="#26323c"/><circle cx="88" cy="50" r="2.6" fill="#26323c"/>
    <path d="M74 60q6 4 12 0" stroke="#9a6b4a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M118 96c14 4 22 14 24 28" stroke="#274b5c" stroke-width="15" fill="none" stroke-linecap="round"/>
    <g class="held-lantern">
      <rect x="128" y="118" width="30" height="38" rx="4" fill="#3a4a5a"/>
      <rect x="134" y="125" width="18" height="24" rx="3" fill="#ffd95e"/>
      <path d="M143 130c2 4 5 6 5 10a5 5 0 1 1-10 0c0-3 2.5-6 5-10z" fill="#ff9a3d"/>
      <path d="M134 118a9 9 0 0 1 18 0" stroke="#c9a86a" stroke-width="3.5" fill="none"/>
    </g>
    <circle cx="143" cy="137" r="34" fill="#ffd95e" opacity=".14"/>
    <path d="M44 100c-10 10-14 24-13 38" stroke="#274b5c" stroke-width="15" fill="none" stroke-linecap="round"/>
  </svg>`;
}

const CREATURES = {
  imp: `<path d="M80 178c-34 0-52-20-52-46 0-30 24-52 52-52s52 22 52 52c0 26-18 46-52 46z" fill="#3f7d8c"/>
    <path d="M52 96c-8-16-4-30 6-40 2 14 8 22 16 28M108 96c8-16 4-30-6-40-2 14-8 22-16 28" fill="#57c7d4"/>
    <circle cx="62" cy="124" r="7" fill="#eaf7ff"/><circle cx="98" cy="124" r="7" fill="#eaf7ff"/>
    <circle cx="62" cy="125" r="3.2" fill="#16303c"/><circle cx="98" cy="125" r="3.2" fill="#16303c"/>
    <path d="M64 152q16 10 32 0" stroke="#16303c" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M70 156l4 8 4-8M84 156l4 8 4-8" fill="#eaf7ff"/>`,
  crab: `<ellipse cx="80" cy="132" rx="52" ry="38" fill="#b6543f"/>
    <path d="M34 112c-20-4-30-20-26-38 16-2 30 8 34 24M126 112c20-4 30-20 26-38-16-2-30 8-34 24" fill="#cf6a4e"/>
    <circle cx="24" cy="66" r="15" fill="#cf6a4e"/><circle cx="136" cy="66" r="15" fill="#cf6a4e"/>
    <path d="M18 58l12 10M142 58l-12 10" stroke="#8c3b28" stroke-width="4" stroke-linecap="round"/>
    <path d="M62 98v-22M98 98v-22" stroke="#8c3b28" stroke-width="6" stroke-linecap="round"/>
    <circle cx="62" cy="70" r="9" fill="#f6e8d8"/><circle cx="98" cy="70" r="9" fill="#f6e8d8"/>
    <circle cx="62" cy="71" r="4" fill="#26323c"/><circle cx="98" cy="71" r="4" fill="#26323c"/>
    <path d="M40 160l-22 18M58 168l-12 20M120 160l22 18M102 168l12 20" stroke="#8c3b28" stroke-width="7" stroke-linecap="round"/>
    <path d="M52 124q28 14 56 0" stroke="#8c3b28" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  gull: `<ellipse cx="80" cy="126" rx="40" ry="44" fill="#dfe9ee"/>
    <path d="M44 104C22 92 10 70 14 48c20 6 34 22 38 42M116 104c22-12 34-34 30-56-20 6-34 22-38 42" fill="#b9cdd6"/>
    <circle cx="80" cy="72" r="24" fill="#eef5f8"/>
    <path d="M80 78l26 8-26 8z" fill="#f2a541"/>
    <circle cx="72" cy="68" r="4" fill="#26323c"/>
    <path d="M58 60q10-8 20-2" stroke="#7d97a5" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M66 168v14M94 168v14M58 184h16M86 184h16" stroke="#f2a541" stroke-width="4" stroke-linecap="round"/>
    <path d="M52 128q28 16 56 0" stroke="#9db8c4" stroke-width="4" fill="none"/>`,
  moth: `<ellipse cx="46" cy="104" rx="42" ry="26" fill="#d9c7a7" transform="rotate(-28 46 104)"/>
    <ellipse cx="114" cy="104" rx="42" ry="26" fill="#d9c7a7" transform="rotate(28 114 104)"/>
    <ellipse cx="52" cy="142" rx="30" ry="18" fill="#c4ab84" transform="rotate(24 52 142)"/>
    <ellipse cx="108" cy="142" rx="30" ry="18" fill="#c4ab84" transform="rotate(-24 108 142)"/>
    <circle cx="40" cy="96" r="8" fill="#8a6f4d" opacity=".55"/><circle cx="120" cy="96" r="8" fill="#8a6f4d" opacity=".55"/>
    <ellipse cx="80" cy="124" rx="15" ry="46" fill="#8a6f4d"/>
    <circle cx="80" cy="74" r="15" fill="#6b543a"/>
    <circle cx="74" cy="72" r="3.4" fill="#ffd95e"/><circle cx="86" cy="72" r="3.4" fill="#ffd95e"/>
    <path d="M72 62C60 46 46 40 34 42M88 62c12-16 26-22 38-20" stroke="#6b543a" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  wraith: `<path d="M80 34c30 0 44 26 44 58 0 34-10 62-20 84-6-14-12-20-24-20s-18 6-24 20C46 154 36 126 36 92c0-32 14-58 44-58z" fill="#2e5d4f" opacity=".94"/>
    <path d="M44 84c-16 6-26 20-28 38M116 84c16 6 26 20 28 38" stroke="#3f7d66" stroke-width="11" fill="none" stroke-linecap="round"/>
    <ellipse cx="64" cy="86" rx="7" ry="11" fill="#c9ffe2"/><ellipse cx="96" cy="86" rx="7" ry="11" fill="#c9ffe2"/>
    <ellipse cx="80" cy="118" rx="9" ry="14" fill="#17382d"/>
    <path d="M52 52q28-16 56 0M48 140q32 14 64 0" stroke="#57a583" stroke-width="4" fill="none" opacity=".7"/>`,
  jelly: `<path d="M36 96a44 44 0 0 1 88 0c0 8-6 12-13 12H49c-7 0-13-4-13-12z" fill="#7d6fc4" opacity=".92"/>
    <path d="M48 108c-4 22 4 34-2 52M68 110c-3 24 5 36 0 58M88 110c3 24-5 36 0 58M108 108c4 22-4 34 2 52" stroke="#a394e0" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="64" cy="82" r="5" fill="#efeaff"/><circle cx="96" cy="82" r="5" fill="#efeaff"/>
    <path d="M68 96q12 7 24 0" stroke="#efeaff" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <circle cx="80" cy="58" r="10" fill="#ffd95e" opacity=".75"/>`,
  warden: `<path d="M80 58c-30 0-44 26-46 62l-3 62h98l-3-62c-2-36-16-62-46-62z" fill="#5a4a3a"/>
    <rect x="40" y="104" width="80" height="12" fill="#8c6a3f"/><rect x="42" y="140" width="76" height="12" fill="#8c6a3f"/>
    <circle cx="80" cy="44" r="23" fill="#7d97a5"/>
    <path d="M57 40a23 23 0 0 1 46 0z" fill="#b6543f"/>
    <circle cx="71" cy="46" r="3.4" fill="#ffd95e"/><circle cx="89" cy="46" r="3.4" fill="#ffd95e"/>
    <path d="M68 58h24" stroke="#26323c" stroke-width="4" stroke-linecap="round"/>
    <circle cx="80" cy="122" r="13" fill="none" stroke="#f2b544" stroke-width="5"/>
    <path d="M80 122v18M73 134h14" stroke="#f2b544" stroke-width="5" stroke-linecap="round"/>
    <path d="M36 96C20 108 14 128 18 150M124 96c16 12 22 32 18 54" stroke="#5a4a3a" stroke-width="17" fill="none" stroke-linecap="round"/>`,
  eels: `<path d="M44 182c-8-40 14-58 6-92C44 64 58 44 46 22" stroke="#3f7d66" stroke-width="17" fill="none" stroke-linecap="round"/>
    <path d="M84 186c-6-44 16-62 8-98C86 60 100 40 90 16" stroke="#57a583" stroke-width="17" fill="none" stroke-linecap="round"/>
    <path d="M120 182c-8-38 12-56 5-88-5-24 8-42-2-64" stroke="#2e5d4f" stroke-width="17" fill="none" stroke-linecap="round"/>
    <circle cx="46" cy="22" r="12" fill="#3f7d66"/><circle cx="90" cy="16" r="12" fill="#57a583"/><circle cx="123" cy="30" r="12" fill="#2e5d4f"/>
    <circle cx="42" cy="20" r="3" fill="#ffd95e"/><circle cx="86" cy="14" r="3" fill="#ffd95e"/><circle cx="119" cy="28" r="3" fill="#ffd95e"/>
    <path d="M36 30q10 6 20 0M80 24q10 6 20 0M113 38q10 6 20 0" stroke="#17382d" stroke-width="3.5" fill="none"/>`,
  beacon: `<path d="M58 190l8-104h28l8 104z" fill="#e8dcc0"/>
    <path d="M62 146h36M65 112h30" stroke="#b6543f" stroke-width="13"/>
    <rect x="56" y="52" width="48" height="36" rx="5" fill="#3a4a5a"/>
    <rect x="64" y="59" width="32" height="22" rx="3" fill="#ffd95e"/>
    <circle cx="80" cy="70" r="8" fill="#fff3c4"/>
    <path d="M52 52l28-22 28 22z" fill="#b6543f"/>
    <path d="M104 62l44-14M104 78l44 12M56 62 12 48M56 78 12 90" stroke="#ffe9a8" stroke-width="6" stroke-linecap="round" opacity=".75"/>
    <path d="M60 120C40 128 30 146 32 166M100 120c20 8 30 26 28 46" stroke="#7d97a5" stroke-width="13" fill="none" stroke-linecap="round"/>
    <circle cx="72" cy="68" r="2.6" fill="#26323c"/><circle cx="88" cy="68" r="2.6" fill="#26323c"/>`,
};

export function creatureSvg(kind) {
  return `<svg viewBox="0 0 160 200" class="figure-svg" aria-hidden="true">
    <ellipse cx="80" cy="190" rx="48" ry="8" fill="#000" opacity=".35"/>
    ${CREATURES[kind] || CREATURES.imp}
  </svg>`;
}

// ---- combat pieces ----
export function hpBarHtml(fighter) {
  const pct = Math.max(0, Math.min(100, (fighter.hp / fighter.maxHp) * 100));
  const low = pct <= 30 ? ' low' : '';
  return `<div class="hpbar${low}"><div class="hpbar-fill" style="width:${pct}%"></div>
    <span class="hpbar-text">${fighter.hp} / ${fighter.maxHp}</span></div>`;
}

export function chipsHtml(fighter) {
  const chips = statusChips(fighter);
  if (!chips.length) return '<div class="chips empty"></div>';
  return `<div class="chips">${chips.map((c) =>
    `<span class="chip chip-${c.cls}" title="${esc(c.label)}">${c.icon} ${esc(c.label)}</span>`).join('')}</div>`;
}

export function enemyHtml(enemy, opts = {}) {
  const intentCls = enemy.intent?.kind === 'attack' ? 'intent-attack' : 'intent-other';
  return `<div class="enemy ${enemy.tier}${opts.targetable ? ' targetable' : ''}${opts.dead ? ' dead' : ''}"
      data-enemy-uid="${enemy.uid}" title="${esc(enemy.name)} — ${esc(intentHint(enemy))}">
    <div class="intent ${intentCls}" title="${esc(intentHint(enemy))}">${esc(intentLabel(enemy))}</div>
    <div class="enemy-figure">${creatureSvg(enemy.kind)}</div>
    <div class="enemy-name">${esc(enemy.name)}</div>
    ${hpBarHtml(enemy)}
    ${chipsHtml(enemy)}
  </div>`;
}

export function keeperHtml(player) {
  return `<div class="keeper" data-keeper="1">
    <div class="keeper-figure">${keeperSvg()}</div>
    <div class="enemy-name">The Keeper</div>
    ${hpBarHtml(player)}
    ${chipsHtml(player)}
  </div>`;
}

// ---- the chart ----
export function mapHtml(map, currentId, reachable, traveled) {
  const W = 880;
  const H = 600;
  const x = (lane) => 70 + lane * ((W - 140) / 6);
  const y = (floor) => H - 46 - floor * ((H - 92) / 8);
  let edges = '';
  for (const row of map.floors) {
    for (const node of row) {
      for (const nextId of node.next) {
        const target = map.byId[nextId];
        const walked = traveled.has(node.id) && traveled.has(nextId);
        const open = node.id === currentId && reachable.includes(nextId);
        edges += `<line x1="${x(node.lane)}" y1="${y(node.floor)}" x2="${x(target.lane)}" y2="${y(target.floor)}"
          class="map-edge${walked ? ' walked' : ''}${open ? ' open' : ''}"/>`;
      }
    }
  }
  let nodes = '';
  for (const row of map.floors) {
    for (const node of row) {
      const t = NODE_TYPES[node.type];
      const isCurrent = node.id === currentId;
      const isReachable = reachable.includes(node.id);
      const cls = ['map-node', `node-${node.type}`,
        isCurrent ? 'current' : '', isReachable ? 'reachable' : '',
        node.visited ? 'visited' : ''].join(' ');
      nodes += `<g class="${cls}" data-node-id="${node.id}" transform="translate(${x(node.lane)},${y(node.floor)})">
        <circle r="${node.type === 'boss' ? 29 : 20}"/>
        <text class="map-icon" y="7">${t.icon}</text>
        <text class="map-label" y="${node.type === 'boss' ? 46 : 34}">${t.label}</text>
        <title>${t.label} — ${t.hint}</title>
      </g>`;
    }
  }
  return `<svg class="map-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Chart of the flooded lighthouse">
    ${edges}${nodes}
    <text class="map-start" x="${W / 2}" y="${H - 8}">▼ the waterline — choose a lit room to climb</text>
  </svg>`;
}
