// enemies.js — the things that live in the flooded lighthouse, and how they
// telegraph. Every enemy declares its next move (its intent) before it acts,
// so the player plans around a known threat instead of guessing.
// Intent kinds: attack {amt,hits}, defend {amt}, buff {bright}, debuff
// {doused|smolder}, summon {id} (boss only).

export const ENEMIES = {
  'puddle-imp': {
    name: 'Puddle Imp', kind: 'imp', hp: [24, 30], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 6, weight: 3 },
      { kind: 'attack', amt: 4, hits: 2, weight: 2 },
      { kind: 'defend', amt: 6, weight: 1 },
    ],
  },
  'brine-crab': {
    name: 'Brine Crab', kind: 'crab', hp: [34, 42], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 8, weight: 3 },
      { kind: 'defend', amt: 9, weight: 2 },
      { kind: 'attack', amt: 11, weight: 1 },
    ],
  },
  'drowned-gull': {
    name: 'Drowned Gull', kind: 'gull', hp: [22, 28], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 5, hits: 2, weight: 3 },
      { kind: 'debuff', doused: 1, weight: 1 },
      { kind: 'attack', amt: 9, weight: 2 },
    ],
  },
  'lantern-moth': {
    name: 'Lantern Moth', kind: 'moth', hp: [20, 26], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 7, weight: 3 },
      { kind: 'buff', bright: 2, weight: 1 },
      { kind: 'debuff', smolder: 2, weight: 1 },
    ],
  },
  'kelp-wraith': {
    name: 'Kelp Wraith', kind: 'wraith', hp: [38, 46], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 10, weight: 3 },
      { kind: 'debuff', doused: 2, weight: 1 },
      { kind: 'defend', amt: 8, weight: 1 },
    ],
  },
  'bell-jelly': {
    name: 'Bell Jelly', kind: 'jelly', hp: [30, 38], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 6, smolder: 2, weight: 3 },
      { kind: 'defend', amt: 10, weight: 1 },
      { kind: 'attack', amt: 12, weight: 1 },
    ],
  },
  'floodgate-warden': {
    name: 'Floodgate Warden', kind: 'warden', hp: [78, 88], tier: 'elite',
    moves: [
      { kind: 'attack', amt: 13, weight: 3 },
      { kind: 'attack', amt: 6, hits: 3, weight: 2 },
      { kind: 'defend', amt: 14, weight: 1 },
      { kind: 'buff', bright: 2, weight: 1 },
    ],
  },
  'choir-of-eels': {
    name: 'Choir of Eels', kind: 'eels', hp: [68, 78], tier: 'elite',
    moves: [
      { kind: 'attack', amt: 5, hits: 3, weight: 3 },
      { kind: 'debuff', smolder: 3, weight: 2 },
      { kind: 'attack', amt: 16, weight: 1 },
    ],
  },
  'drowned-beacon': {
    name: 'The Drowned Beacon', kind: 'beacon', hp: [150, 150], tier: 'boss',
    moves: [
      { kind: 'attack', amt: 14, weight: 3 },
      { kind: 'attack', amt: 7, hits: 2, smolder: 2, weight: 2 },
      { kind: 'defend', amt: 16, weight: 1 },
      { kind: 'buff', bright: 2, weight: 1 },
    ],
    enragedMoves: [
      { kind: 'attack', amt: 9, hits: 3, weight: 3 },
      { kind: 'attack', amt: 20, weight: 2 },
      { kind: 'debuff', doused: 2, smolder: 3, weight: 1 },
    ],
  },
};

let uid = 1;
export function spawnEnemy(id, rng, floor = 0) {
  const def = ENEMIES[id];
  const scale = def.tier === 'normal' ? Math.floor(floor / 3) * 3 : 0;
  const hp = rng.int(def.hp[0], def.hp[1]) + scale;
  return {
    uid: uid++, id, name: def.name, kind: def.kind, tier: def.tier,
    hp, maxHp: hp, block: 0,
    kindled: 0, doused: 0, smolder: 0, bright: 0,
    intent: null, lastKind: null, phase: 1, summoned: false,
  };
}

// Which pack guards a room. Early floors are gentle; elites and the boss
// always arrive alone (the boss may call a moth once it is enraged).
export function encounterFor(nodeType, floor, rng) {
  if (nodeType === 'boss') return ['drowned-beacon'];
  if (nodeType === 'elite') return [rng.pick(['floodgate-warden', 'choir-of-eels'])];
  const pool = floor <= 1
    ? ['puddle-imp', 'drowned-gull', 'lantern-moth']
    : floor <= 4
      ? ['puddle-imp', 'brine-crab', 'drowned-gull', 'lantern-moth', 'bell-jelly']
      : ['brine-crab', 'kelp-wraith', 'bell-jelly', 'lantern-moth', 'drowned-gull'];
  const count = floor === 0 ? 1 : rng.chance(0.55) ? 2 : 1;
  const pack = [];
  for (let i = 0; i < count; i++) pack.push(rng.pick(pool));
  if (count === 2 && pack[0] === pack[1] && rng.chance(0.7)) {
    pack[1] = rng.pick(pool.filter((p) => p !== pack[0]));
  }
  return pack;
}

// Choose the enemy's next telegraphed move. Avoids repeating a buff or a
// defend twice in a row; the boss changes its whole pattern when enraged.
export function rollIntent(enemy, rng) {
  const def = ENEMIES[enemy.id];
  if (enemy.tier === 'boss' && enemy.phase === 2 && !enemy.summoned) {
    enemy.summoned = true;
    enemy.intent = { kind: 'summon', id: 'lantern-moth' };
    return enemy.intent;
  }
  const moves = enemy.tier === 'boss' && enemy.phase === 2 ? def.enragedMoves : def.moves;
  const options = moves.filter(
    (m) => !((m.kind === 'buff' || m.kind === 'defend') && enemy.lastKind === m.kind),
  );
  const chosen = rng.sample(options, 1, (m) => m.weight || 1)[0];
  enemy.intent = { ...chosen };
  delete enemy.intent.weight;
  enemy.lastKind = chosen.kind;
  return enemy.intent;
}

export function intentLabel(enemy) {
  const it = enemy.intent;
  if (!it) return '…';
  const bonus = enemy.bright || 0;
  const weak = enemy.doused > 0 ? 0.75 : 1;
  const hit = Math.max(0, Math.floor(((it.amt || 0) + bonus) * weak));
  switch (it.kind) {
    case 'attack': {
      const extra = it.smolder ? ` +${it.smolder} Smolder` : '';
      return it.hits > 1 ? `⚔ ${hit}×${it.hits}${extra}` : `⚔ ${hit}${extra}`;
    }
    case 'defend': return `⛨ Block ${it.amt}`;
    case 'buff': return `✦ Bright +${it.bright}`;
    case 'debuff': {
      const bits = [];
      if (it.doused) bits.push(`${it.doused} Doused`);
      if (it.smolder) bits.push(`${it.smolder} Smolder`);
      return `☁ ${bits.join(', ')}`;
    }
    case 'summon': return '✦ Calls a moth';
    default: return '…';
  }
}

export function intentHint(enemy) {
  const it = enemy.intent;
  if (!it) return '';
  return {
    attack: 'It will attack you.',
    defend: 'It will gain Block.',
    buff: 'It will grow brighter (more damage).',
    debuff: 'It will douse your flame.',
    summon: 'It will call a Lantern Moth.',
  }[it.kind] || '';
}
