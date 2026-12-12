// combat.js — the arithmetic of a fight: damage, Block, and statuses.
// Pure functions over plain fighter objects ({hp, block, kindled, doused,
// smolder, bright}); main.js owns the turn flow and the animation timing,
// so this file can be reasoned about (and tested) on its own.

// One hit, after Bright, Doused and Kindled have had their say.
export function hitDamage(base, attacker, defender) {
  let dmg = base + (attacker?.bright || 0);
  if (attacker?.doused > 0) dmg = Math.floor(dmg * 0.75);
  if (defender?.kindled > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
}

// Apply already-computed damage through Block. Returns what got through.
export function applyDamage(target, amount) {
  const blocked = Math.min(target.block || 0, amount);
  target.block = (target.block || 0) - blocked;
  const through = amount - blocked;
  target.hp = Math.max(0, target.hp - through);
  return { blocked, through, died: target.hp <= 0 };
}

export function gainBlock(fighter, amount) {
  fighter.block = Math.min(99, (fighter.block || 0) + amount);
}

// Statuses tick down at the end of their owner's turn, except Smolder,
// which burns first and then fades by one.
export function tickDownStatuses(fighter) {
  if (fighter.kindled > 0) fighter.kindled--;
  if (fighter.doused > 0) fighter.doused--;
}

export function smolderBurn(fighter) {
  if (!fighter.smolder) return 0;
  const burn = fighter.smolder;
  fighter.smolder = Math.max(0, fighter.smolder - 1);
  fighter.hp = Math.max(0, fighter.hp - burn);
  return burn;
}

export function statusChips(fighter) {
  const chips = [];
  if (fighter.block > 0) chips.push({ icon: '⛨', label: `Block ${fighter.block}`, cls: 'block' });
  if (fighter.bright > 0) chips.push({ icon: '✦', label: `Bright ${fighter.bright}`, cls: 'bright' });
  if (fighter.kindled > 0) chips.push({ icon: '♨', label: `Kindled ${fighter.kindled}`, cls: 'kindled' });
  if (fighter.doused > 0) chips.push({ icon: '☁', label: `Doused ${fighter.doused}`, cls: 'doused' });
  if (fighter.smolder > 0) chips.push({ icon: '∴', label: `Smolder ${fighter.smolder}`, cls: 'smolder' });
  return chips;
}

// Relics: passive keepsakes, mostly from elites. `hook` names where main.js
// consults them (combat start, gold, shop prices, first turn).
export const RELICS = [
  { id: 'wax-seal', name: 'Wax Seal', icon: '⬣', text: 'Start each fight with 6 Block.' },
  { id: 'storm-glass', name: 'Storm Glass', icon: '◐', text: 'Gain 1 extra Energy on your first turn.' },
  { id: 'moth-lantern', name: 'Moth Lantern', icon: '✿', text: 'Draw 1 extra card on your first turn.' },
  { id: 'tide-pearl', name: 'Tide Pearl', icon: '●', text: 'Gain 25% more gold from fights.' },
  { id: 'brass-key', name: 'Brass Key', icon: '⚷', text: 'Shop prices are 20% lower.' },
  { id: 'salt-charm', name: 'Salt Charm', icon: '+', text: '+8 max HP, and heal 8 now.' },
  { id: 'ember-heart', name: 'Ember Heart', icon: '♥', text: 'Heal 3 HP after each fight.' },
  { id: 'gull-feather', name: 'Gull Feather', icon: '≋', text: 'The first attack against you each fight deals 0.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const POTIONS = [
  { id: 'ember-draught', name: 'Ember Draught', icon: '♨', text: 'Deal 12 damage to ALL enemies.' },
  { id: 'keeper-tonic', name: "Keeper's Tonic", icon: '✚', text: 'Heal 14 HP.' },
  { id: 'spark-oil', name: 'Spark Oil', icon: '✦', text: 'Gain 2 Energy and draw 1 card.' },
];
export const POTION_BY_ID = Object.fromEntries(POTIONS.map((p) => [p.id, p]));
