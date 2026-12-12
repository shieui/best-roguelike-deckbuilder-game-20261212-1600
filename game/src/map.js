// map.js — the climb: a branching chart of rooms up the flooded lighthouse.
// Eight floors of choices, then the lamp room. Every path reaches the boss;
// what differs is what you meet (and what you can buy, heal, or risk) en route.

export const NODE_TYPES = {
  battle: { icon: '⚔', label: 'Battle', hint: 'Fight for gold and a card' },
  elite: { icon: '☠', label: 'Elite', hint: 'A hard fight — a relic if you win' },
  rest: { icon: '✚', label: 'Rest', hint: 'Heal, or upgrade a card' },
  shop: { icon: '◉', label: 'Shop', hint: 'Spend gold on cards and care' },
  event: { icon: '?', label: 'Strange Tide', hint: 'Something glimmers in the water' },
  boss: { icon: '♜', label: 'The Lamp Room', hint: 'The Drowned Beacon waits' },
};

export const FLOORS = 8; // choice floors, then the boss floor above them

function typeForFloor(floor, rng) {
  if (floor === 0) return 'battle';
  if (floor === FLOORS - 1) return rng.chance(0.7) ? 'rest' : 'shop';
  const roll = rng.next();
  if (floor >= 2 && roll < 0.16) return 'elite';
  if (roll < 0.30) return 'event';
  if (roll < 0.42) return 'shop';
  if (roll < 0.54) return 'rest';
  return 'battle';
}

// Nodes carry grid coordinates (floor, lane) for layout and `next` edges to
// the floor above. Lanes are spread across 0..6 so edges read as a chart.
export function generateMap(rng) {
  const floors = [];
  for (let floor = 0; floor < FLOORS; floor++) {
    const count = floor === 0 ? 3 : rng.int(2, 4);
    const lanes = rng.sample([0, 1, 2, 3, 4, 5, 6], count).sort((a, b) => a - b);
    floors.push(lanes.map((lane, i) => ({
      id: `f${floor}n${i}`,
      floor,
      lane,
      type: typeForFloor(floor, rng),
      next: [],
      visited: false,
    })));
  }
  const boss = { id: 'boss', floor: FLOORS, lane: 3, type: 'boss', next: [], visited: false };
  const all = [...floors, [boss]];

  for (let floor = 0; floor < FLOORS; floor++) {
    const here = all[floor];
    const above = all[floor + 1];
    for (const node of here) {
      // Connect to the nearest room above, plus a neighbour when close,
      // so the chart branches instead of forming straight columns.
      const sorted = above.slice().sort(
        (a, b) => Math.abs(a.lane - node.lane) - Math.abs(b.lane - node.lane),
      );
      node.next.push(sorted[0].id);
      if (sorted[1] && Math.abs(sorted[1].lane - node.lane) <= 2 && rng.chance(0.65)) {
        node.next.push(sorted[1].id);
      }
    }
    // No orphan rooms: anything above with no way in gets an edge from
    // the closest room below.
    for (const target of above) {
      if (!here.some((n) => n.next.includes(target.id))) {
        const closest = here.slice().sort(
          (a, b) => Math.abs(a.lane - target.lane) - Math.abs(b.lane - target.lane),
        )[0];
        closest.next.push(target.id);
      }
    }
  }

  const byId = {};
  for (const row of all) for (const node of row) byId[node.id] = node;
  return { floors: all, byId, bossId: boss.id };
}

// Rooms the keeper may step into next: the ground floor at the start,
// otherwise wherever the current room's edges lead.
export function reachableNodes(map, currentId) {
  if (!currentId) return map.floors[0].map((n) => n.id);
  return map.byId[currentId]?.next ?? [];
}
