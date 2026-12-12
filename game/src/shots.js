// shots.js — deterministic showcase states for screenshots (?shot=…).
// Each mode drives the real state machine into a mid-run moment a player
// could genuinely reach: a fight with intents showing, the branching chart,
// a card reward, and the boss. Nothing here is a mock-up; it is the game,
// further along, with a fixed seed.

export function setupShot(mode, api) {
  const run = api.newRun(api.seed);

  // A keeper partway up: some gold spent and earned, a deck that has grown,
  // relics on the belt, a few floors of chart already walked.
  function seasonedKeeper() {
    run.hp = 54;
    run.gold = 137;
    run.deck.push(
      api.makeCard('kindling-slash', true),
      api.makeCard('twin-flames'),
      api.makeCard('salt-brand'),
      api.makeCard('beacon-call'),
      api.makeCard('mirror-wax'),
      api.makeCard('oil-flask'),
      api.makeCard('moth-swarm'),
    );
    api.grantRelic('wax-seal');
    api.grantRelic('storm-glass');
    api.grantRelic('tide-pearl');
    run.potions = ['ember-draught', 'keeper-tonic'];
    run.stats.kills = 7;
    run.stats.cardsPlayed = 31;
    run.stats.goldEarned = 188;
  }

  // Walk the chart along first edges so the map shows a travelled road.
  function walkChart(floors) {
    let node = run.map.floors[0][1] || run.map.floors[0][0];
    for (let i = 0; i < floors && node; i++) {
      node.visited = true;
      run.traveled.add(node.id);
      run.currentId = node.id;
      node = run.map.byId[node.next[0]];
    }
    run.stats.floorsClimbed = floors;
  }

  if (mode === 'cover') {
    seasonedKeeper();
    walkChart(3);
    api.startCombat('battle', 2);
    const combat = api.getCombat();
    // Stage a legible mid-fight: two named foes with clear intents, one
    // already Kindled, the keeper behind Block with a full, varied hand.
    combat.enemies.length = 0;
    const { spawnEnemy, rollIntent } = api.enemies;
    const crab = spawnEnemy('brine-crab', run.rng, 3);
    crab.hp = 31; crab.maxHp = 42; crab.kindled = 2;
    crab.intent = { kind: 'attack', amt: 11 };
    const moth = spawnEnemy('lantern-moth', run.rng, 3);
    moth.hp = 23; moth.maxHp = 26; moth.bright = 2;
    moth.intent = { kind: 'attack', amt: 7 };
    combat.enemies.push(crab, moth);
    combat.player.block = 8;
    combat.player.bright = 1;
    combat.energy = 3;
    combat.turn = 3;
    combat.log = 'Turn 3 — the Crab will hit for 11. Kindled foes take +50% damage.';
    combat.hand = [
      api.makeCard('kindling-slash', true),
      api.makeCard('twin-flames'),
      api.makeCard('tide-veil'),
      api.makeCard('beacon-call'),
      api.makeCard('lantern-swing'),
    ];
    combat.drawPile = run.deck.slice(0, 9);
    combat.discardPile = run.deck.slice(9, 13);
    api.render();
    return;
  }

  if (mode === 'map') {
    seasonedKeeper();
    walkChart(3);
    api.setScreen('map');
    api.render();
    return;
  }

  if (mode === 'reward') {
    seasonedKeeper();
    walkChart(4);
    api.setReward({
      cards: [
        api.makeCard('cinder-rain'),
        api.makeCard('everburning'),
        api.makeCard('salt-circle'),
      ],
      gold: 24,
      relic: null,
      potion: null,
      elite: false,
    });
    api.setScreen('reward');
    api.render();
    return;
  }

  if (mode === 'boss') {
    seasonedKeeper();
    run.hp = 61;
    walkChart(8);
    run.currentId = run.map.bossId;
    run.traveled.add(run.map.bossId);
    run.map.byId[run.map.bossId].visited = true;
    api.startCombat('boss', 8);
    const combat = api.getCombat();
    const boss = combat.enemies[0];
    boss.hp = 96;
    boss.kindled = 1;
    boss.intent = { kind: 'attack', amt: 7, hits: 2, smolder: 2 };
    combat.player.block = 6;
    combat.energy = 3;
    combat.turn = 4;
    combat.log = 'The Drowned Beacon gathers its light — 7×2 and Smolder, unless you stop it.';
    combat.hand = [
      api.makeCard('deep-current'),
      api.makeCard('salt-circle'),
      api.makeCard('ember-jab'),
      api.makeCard('waxen-heart'),
      api.makeCard('kindling-slash', true),
    ];
    combat.drawPile = run.deck.slice(0, 10);
    combat.discardPile = run.deck.slice(10, 15);
    api.render();
    return;
  }

  api.render();
}
