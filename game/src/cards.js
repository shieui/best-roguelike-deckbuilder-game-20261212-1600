// cards.js — every card the keeper can carry, and how a card describes itself.
// Effects are data: combat.js reads the fields, cardText() turns them into the
// words on the card face, so text and behaviour can never disagree.
// Statuses: Kindled (takes +50% damage), Doused (deals 25% less damage),
// Smolder (burns at the start of its turn), Bright (+damage on every hit).

export const RARITY = {
  starter: { label: 'Starter', color: '#8fa3b8' },
  common: { label: 'Common', color: '#c8d6e2' },
  uncommon: { label: 'Uncommon', color: '#57c7d4' },
  rare: { label: 'Rare', color: '#f2b544' },
};

// Fields: dmg/hits (per hit), aoe, block, draw, energy, heal, kindled,
// doused, smolder, bright (self), allDoused, allKindled, exhaust, power.
export const CARDS = [
  { id: 'wick-strike', name: 'Wick Strike', cost: 1, type: 'Attack', rarity: 'starter', art: 'flame', dmg: 6, up: { dmg: 3 } },
  { id: 'wax-guard', name: 'Wax Guard', cost: 1, type: 'Skill', rarity: 'starter', art: 'shield', block: 5, up: { block: 3 } },
  { id: 'ember-jab', name: 'Ember Jab', cost: 0, type: 'Attack', rarity: 'common', art: 'spark', dmg: 4, up: { dmg: 3 } },
  { id: 'kindling-slash', name: 'Kindling Slash', cost: 1, type: 'Attack', rarity: 'common', art: 'flame', dmg: 8, kindled: 1, up: { dmg: 3, kindled: 1 } },
  { id: 'twin-flames', name: 'Twin Flames', cost: 1, type: 'Attack', rarity: 'common', art: 'twin', dmg: 4, hits: 2, up: { dmg: 2 } },
  { id: 'brine-dart', name: 'Brine Dart', cost: 1, type: 'Attack', rarity: 'common', art: 'drop', dmg: 5, doused: 1, up: { dmg: 3, doused: 1 } },
  { id: 'salt-brand', name: 'Salt Brand', cost: 1, type: 'Attack', rarity: 'common', art: 'brand', dmg: 6, smolder: 3, up: { dmg: 2, smolder: 2 } },
  { id: 'tide-veil', name: 'Tide Veil', cost: 1, type: 'Skill', rarity: 'common', art: 'wave', block: 8, up: { block: 4 } },
  { id: 'trim-the-wick', name: 'Trim the Wick', cost: 0, type: 'Skill', rarity: 'common', art: 'scissors', draw: 2, exhaust: true, up: { draw: 1 } },
  { id: 'oil-flask', name: 'Oil Flask', cost: 1, type: 'Skill', rarity: 'common', art: 'flask', energy: 2, draw: 1, exhaust: true, up: { cost: -1 } },
  { id: 'lantern-swing', name: 'Lantern Swing', cost: 2, type: 'Attack', rarity: 'uncommon', art: 'lantern', dmg: 14, up: { dmg: 5 } },
  { id: 'moth-swarm', name: 'Moth Swarm', cost: 1, type: 'Attack', rarity: 'uncommon', art: 'moth', dmg: 3, hits: 3, up: { dmg: 1 } },
  { id: 'cinder-rain', name: 'Cinder Rain', cost: 2, type: 'Attack', rarity: 'uncommon', art: 'rain', dmg: 7, aoe: true, up: { dmg: 3 } },
  { id: 'flare-up', name: 'Flare Up', cost: 2, type: 'Attack', rarity: 'uncommon', art: 'flare', dmg: 11, energyIfKindled: 1, up: { dmg: 4 } },
  { id: 'salt-circle', name: 'Salt Circle', cost: 1, type: 'Skill', rarity: 'uncommon', art: 'circle', block: 6, allDoused: 1, up: { block: 3, allDoused: 1 } },
  { id: 'beacon-call', name: 'Beacon Call', cost: 1, type: 'Skill', rarity: 'uncommon', art: 'beacon', allKindled: 2, draw: 1, up: { allKindled: 1 } },
  { id: 'mirror-wax', name: 'Mirror Wax', cost: 2, type: 'Skill', rarity: 'uncommon', art: 'mirror', block: 13, up: { block: 5 } },
  { id: 'undertow', name: 'Undertow', cost: 1, type: 'Skill', rarity: 'uncommon', art: 'wave', doused: 2, draw: 1, up: { doused: 1, draw: 1 } },
  { id: 'relight', name: 'Relight', cost: 1, type: 'Skill', rarity: 'uncommon', art: 'heart', heal: 5, block: 4, exhaust: true, up: { heal: 3, block: 2 } },
  { id: 'deep-current', name: 'Deep Current', cost: 3, type: 'Attack', rarity: 'rare', art: 'current', dmg: 22, draw: 1, up: { dmg: 7 } },
  { id: 'pyre-dance', name: 'Pyre Dance', cost: 2, type: 'Attack', rarity: 'rare', art: 'pyre', dmg: 5, hits: 2, aoe: true, up: { dmg: 2 } },
  { id: 'everburning', name: 'Everburning', cost: 2, type: 'Power', rarity: 'rare', art: 'sun', bright: 2, up: { bright: 1 } },
  { id: 'waxen-heart', name: 'Waxen Heart', cost: 2, type: 'Power', rarity: 'rare', art: 'heart', power: { blockEachTurn: 4 }, up: { cost: -1 } },
  { id: 'storm-lamp', name: 'Storm Lamp', cost: 3, type: 'Power', rarity: 'rare', art: 'storm', power: { zapEachTurn: 6 }, up: { cost: -1 } },
  { id: 'keepers-oath', name: "Keeper's Oath", cost: 1, type: 'Power', rarity: 'uncommon', art: 'key', power: { drawEachTurn: 1 }, up: { cost: -1 } },
  { id: 'second-flame', name: 'Second Flame', cost: 0, type: 'Skill', rarity: 'rare', art: 'twin', energy: 1, exhaust: true, up: { draw: 1 } },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export function startingDeck() {
  return [
    'wick-strike', 'wick-strike', 'wick-strike', 'wick-strike',
    'wax-guard', 'wax-guard', 'wax-guard', 'wax-guard',
    'kindling-slash', 'tide-veil',
  ].map((id) => makeCard(id));
}

let uid = 1;
// A card in a deck: the definition plus per-run state (upgraded or not).
export function makeCard(id, upgraded = false) {
  return { uid: uid++, id, upgraded };
}

// The effective numbers of a card instance (definition + upgrade deltas).
export function cardStats(card) {
  const def = CARD_BY_ID[card.id];
  const s = { ...def };
  if (card.upgraded && def.up) {
    for (const [k, v] of Object.entries(def.up)) s[k] = (s[k] || 0) + v;
  }
  s.cost = Math.max(0, s.cost);
  return s;
}

export function cardName(card) {
  return CARD_BY_ID[card.id].name + (card.upgraded ? '+' : '');
}

export function needsTarget(card) {
  const s = cardStats(card);
  return !s.aoe && (s.dmg || s.kindled || s.doused || s.smolder) && !s.allDoused && !s.allKindled
    ? true
    : Boolean(s.doused && !s.allDoused);
}

export function cardText(card) {
  const s = cardStats(card);
  const parts = [];
  if (s.dmg) {
    const hits = s.hits || 1;
    parts.push(`Deal ${s.dmg}${hits > 1 ? ` × ${hits}` : ''} damage${s.aoe ? ' to ALL enemies' : ''}.`);
  }
  if (s.kindled) parts.push(`Apply ${s.kindled} Kindled.`);
  if (s.allKindled) parts.push(`Apply ${s.allKindled} Kindled to ALL enemies.`);
  if (s.doused) parts.push(`Apply ${s.doused} Doused.`);
  if (s.allDoused) parts.push(`Apply ${s.allDoused} Doused to ALL enemies.`);
  if (s.smolder) parts.push(`Apply ${s.smolder} Smolder.`);
  if (s.block) parts.push(`Gain ${s.block} Block.`);
  if (s.heal) parts.push(`Heal ${s.heal} HP.`);
  if (s.bright) parts.push(`Gain ${s.bright} Bright.`);
  if (s.energy) parts.push(`Gain ${s.energy} Energy.`);
  if (s.energyIfKindled) parts.push(`If the target is Kindled, gain ${s.energyIfKindled} Energy.`);
  if (s.draw) parts.push(`Draw ${s.draw} card${s.draw > 1 ? 's' : ''}.`);
  if (s.power?.blockEachTurn) parts.push(`At the start of your turn, gain ${s.power.blockEachTurn} Block.`);
  if (s.power?.zapEachTurn) parts.push(`At the start of your turn, deal ${s.power.zapEachTurn} damage to a random enemy.`);
  if (s.power?.drawEachTurn) parts.push(`Draw ${s.power.drawEachTurn} extra card each turn.`);
  if (s.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

// Reward pool: everything that is not a starter card.
export function rewardPool() {
  return CARDS.filter((c) => c.rarity !== 'starter');
}

export function rarityWeight(card, floor) {
  if (card.rarity === 'rare') return 0.35 + floor * 0.05;
  if (card.rarity === 'uncommon') return 1.6;
  return 3;
}

export function shopPrice(card, rng) {
  const base = { common: 45, uncommon: 75, rare: 130, starter: 30 }[card.rarity];
  return base + rng.int(-8, 12);
}
