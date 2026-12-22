const assert = require('node:assert/strict');
const G = require('./dist/game.js');

const start = seed => G.applyOpening(G.initial(seed));
const ids = s => s.pending.actions.map(x => x.id);
const reading = s => s.pending.predictions[0]?.id ?? null;
const next = (s, id) => G.step(s, reading(s), id);
const ride = (s, ...actions) => actions.reduce(next, s);

// Supply a particular legal choice, including ones that an offline run might never select.
function reply(actionId, meaning = 'unknown', noticed = true) {
  return {
    noticed, actionId, reason: '想看清门口。',
    interpretations: [meaning, ...['unknown', 'exit', 'space'].filter(x => x !== meaning)]
      .slice(0, 3).map((meaning, i) => ({id: 'i' + i, meaning, text: meaning})),
    predictions: ['stay', 'adjust', 'leave'].map((behavior, i) => ({id: 'f' + i, behavior, text: behavior})),
    interpretationId: 'i0', predictionId: 'f1'
  };
}
const force = (s, id, actionId) => G.step(s, reading(s), id, reply(actionId));

const unstarted = G.initial();
assert.throws(() => G.step(unstarted, 'p0', 'bag'));
const opening = G.applyOpening(G.initial(1), reply('glance'));
assert.equal(opening.turn, 0);
assert.equal(opening.history.length, 0);
assert.ok(G.legalReactions(G.npcContext(opening, 'bag')).includes('shift'));
assert.throws(() => G.applyOpening(opening));
assert.throws(() => G.step(opening, null, 'bag'));
assert.throws(() => G.step(opening, 'p0', 'return'));
assert.throws(() => G.step(opening, 'p0', 'bag', reply('acknowledge')));
assert.throws(() => G.step(opening, 'p0', 'bag', {...reply('shift'), predictionId: 'invented'}));
assert.throws(() => G.step(opening, 'p0', 'bag', {...reply('shift'), interpretationId: 'invented'}));
assert.throws(() => G.step(opening, 'p0', 'bag', reply('shift', 'unknown', false)));
assert.throws(() => G.step(opening, 'p0', 'bag', null, 'fake'));

// Looking again changes the player's record, never the stranger's information.
const first = G.step(opening, 'p0', 'bag');
const revised = G.step(opening, 'p1', 'bag', null, 'p0');
assert.equal(revised.lookUsed, true);
assert.equal(revised.pending.detail, null);
assert.ok(first.pending.detail);
assert.equal(first.history[0].detail, null);
assert.equal(first.history[0].firstReading, null);
assert.equal(revised.history[0].firstReading.id, 'p0');
assert.equal(revised.history[0].detail, opening.pending.detail);
assert.equal(revised.history[0].prediction.id, 'p1');
assert.deepEqual(G.npcContext(first, 'route'), G.npcContext(revised, 'route'));
assert.deepEqual(first.lastDecision, revised.lastDecision);
assert.equal(opening.lookUsed, false);
assert.throws(() => G.step(revised, 'p1', 'route', null, 'p0'));
assert.equal(new Set([0, 1, 2].map(n => start(n).pending.detail)).size, 3);

const quiet = G.npcContext(opening, 'window');
assert.equal(quiet.mustNotice, false);
assert.throws(() => G.step(opening, 'p0', 'window', reply('shift', 'exit', false)));
const unnoticed = G.step(opening, 'p0', 'window', reply(G.legalReactions(quiet)[0], quiet.priorUnderstanding, false));
assert.equal(unnoticed.lastDecision.observation, '');
const nextQuiet = G.npcContext(unnoticed, 'window');
assert.equal(nextQuiet.mustNotice, true);
assert.equal(nextQuiet.observedHistory.length, 0);
assert.throws(() => G.step(unnoticed, 'p0', 'window', reply('brace_seat', quiet.priorUnderstanding, false)));

// Changing a private reading can leave a different echo without teaching it to the stranger.
const brake = ride(opening, 'bag', 'route');
assert.equal(reading(brake), null);
assert.throws(() => G.step(brake, 'p0', 'feet'));
const bell = force(brake, 'feet', 'stand_aside');
const before = JSON.stringify(bell);
const both = force(bell, 'stand', 'hold');
const one = force(bell, 'feet', 'hold');
assert.equal(both.position, 'standing');
assert.equal(both.playerPosition, 'standing');
assert.equal(one.playerPosition, 'seated');
assert.notEqual(both.pending.trace, one.pending.trace);
assert.ok(ids(both).includes('sit_back') && !ids(both).includes('stand'));
assert.ok(ids(one).includes('stand') && !ids(one).includes('sit_back'));
const recorded = both.history.at(-1);
const alternate = G.step(bell, 'p1', 'stand', null, 'p0', recorded);
assert.equal(alternate.history.at(-1).replayed, true);
assert.equal(alternate.lastDecision, recorded.npc.after);
const changed = G.step(bell, 'p1', 'feet', reply('sit_back'), null, recorded);
assert.equal(changed.history.at(-1).replayed, false);
assert.equal(changed.position, 'seated');
assert.equal(changed.playerPosition, 'seated');
const otherRide = G.step({...bell, lastDecision: {...bell.lastDecision}}, 'p1', 'stand', reply('check_stop'), null, recorded);
assert.equal(otherRide.history.at(-1).replayed, false);
assert.notEqual(both.pending.echo, alternate.pending.echo);
assert.deepEqual(G.npcContext(both, 'hold'), G.npcContext(alternate, 'hold'));
assert.equal(JSON.stringify(bell), before);
assert.equal(force(both, 'ask', 'acknowledge').ending.kind, 'contact');
const passed = force(both, 'ask', 'miss');
assert.equal(passed.turn, 5);
assert.equal(passed.done, false);
assert.equal(passed.pending.cue, passed.lastDecision.action);

// One shared starting state, four distinct physical outcomes at the next stop.
const slip = next(both, 'sit_back');
const hand = force(slip, 'rescue', 'search');
const shoe = force(slip, 'pin', 'search');
const floor = force(slip, 'ignore', 'search');
const returned = force(slip, 'ignore', 'recover_ticket');
assert.deepEqual([hand, shoe, floor, returned].map(s => s.ticket), ['hand', 'shoe', 'floor', 'returned']);
assert.equal(new Set([hand, shoe, floor, returned].map(s => s.pending.trace)).size, 4);
assert.ok(ids(hand).includes('return') && ids(hand).includes('release'));
assert.ok(ids(shoe).includes('point') && ids(shoe).includes('rescue'));
assert.ok(ids(floor).includes('point') && !ids(floor).includes('return'));
assert.ok(ids(returned).includes('nod') && !ids(returned).includes('point'));
const accepted = force(hand, 'return', 'acknowledge');
assert.equal(accepted.ending.kind, 'contact');
assert.equal(accepted.ticket, 'returned');
assert.equal(force(hand, 'return', 'miss').ticket, 'hand');
assert.equal(force(shoe, 'point', 'acknowledge').ending.kind, 'contact');
assert.equal(force(returned, 'nod', 'acknowledge').ending.kind, 'contact');
const seat = force(hand, 'release', 'move_across');
assert.equal(seat.ticket, 'seat');
assert.ok(ids(seat).includes('point'));
const distant = next(seat, 'space');
assert.equal(distant.playerPosition, 'front');
assert.equal(distant.position, 'across');
assert.equal(force(distant, 'thanks', 'acknowledge').ending.kind, 'contact');
const noAnswer = force(distant, 'thanks', 'miss');
assert.equal(noAnswer.ending.kind, 'apart');
assert.match(noAnswer.ending.text, /柳桥/);
assert.doesNotMatch(noAnswer.ending.text, /东门/);
const stillCarrying = ride(hand, 'window', 'window');
assert.ok(ids(stillCarrying).includes('return') && !ids(stillCarrying).includes('thanks'));
assert.equal(next(stillCarrying, 'leave').ticket, 'seat');
const early = ride(start(0), 'feet', 'route', 'steady', 'feet', 'stay', 'rescue');
assert.equal(early.turn, 6);
assert.match(force(early, 'ask', 'miss').ending.text, /东门/);
assert.equal(force(early, 'ask', 'acknowledge').ending.kind, 'contact');
assert.match(next(early, 'window').ending.text, /东门/);

// Traverse representative states. Preserve ticket, attention and posture when merging paths.
let states = 0, transitions = 0, readingChecks = 0;
const lengths = new Set();
for (const seed of [0, 1, 2]) {
  let frontier = [start(seed)];
  while (frontier.length) {
    const queue = new Map();
    for (const s of frontier) {
      states++;
      assert.equal(s.pending.cue, s.lastDecision.action);
      assert.equal(s.history.length, s.turn);
      assert.ok(ids(s).length >= 2 && ids(s).length <= 4);
      assert.equal(new Set(ids(s)).size, ids(s).length);
      assert.equal(Boolean(s.pending.predictions.length), ![2, 5, 8].includes(s.turn));
      if (s.lookUsed) assert.equal(s.pending.detail, null);
      const snapshot = JSON.stringify(s);
      for (const id of ids(s)) {
        const c = G.npcContext(s, id);
        assert.ok(!('prediction' in c) && !('firstReading' in c));
        const opts = G.legalReactions(c);
        assert.ok(opts.length);
        assert.throws(() => G.modelResponse(c, reply('invented')));
        if (c.mustNotice) assert.throws(() => G.modelResponse(c, reply(opts[0], c.priorUnderstanding, false)));
        const n = next(s, id);
        transitions++;
        const event = n.history.at(-1), r = event.npc.after;
        for (const p of s.pending.predictions.slice(1)) {
          const other = G.step(s, p.id, id);
          assert.deepEqual(other.lastDecision, r);
          assert.deepEqual(other.ending, n.ending);
          if (!n.done) {
            const nextAction = ids(n)[0];
            assert.deepEqual(G.npcContext(n, nextAction), G.npcContext(other, nextAction));
          }
          readingChecks++;
        }
        assert.deepEqual(event.npc.before, s.lastDecision);
        assert.equal(event.action.id, id);
        assert.equal(r.interpretations.length, 3);
        assert.equal(r.predictions.length, 3);
        assert.ok(r.actionOptions.every(action => action.text?.trim()));
        assert.ok(opts.includes(r.actionId));
        assert.equal(n.history.length, s.turn + 1);
        if (n.done) {
          if (n.ending.kind === 'apart') lengths.add(n.history.length);
          assert.throws(() => G.step(n, null, id));
        } else {
          assert.equal(n.pending.cue, r.action);
          const key = [n.turn, n.ticket, n.playerPosition, n.position, n.impression, r.noticed, r.actionId].join('/');
          queue.set(key, n);
        }
      }
      assert.equal(JSON.stringify(s), snapshot);
    }
    frontier = [...queue.values()];
  }
}
assert.deepEqual([...lengths].sort(), [7, 9]);
console.log({states, transitions, readingChecks, checks:'重看、解读隔离、位置与小票、错过与回应、两处离站、回溯记录'});

// A player can stand to make room without communicating the intention.
assert.equal(G.npcContext(bell,'stand').playerObservableAction.text,'抱着包站了起来');
assert.equal(G.npcContext(both,'hold').observedHistory.at(-1).observedAction,'抱着包站了起来');
assert.doesNotMatch(G.npcContext(first,'route').playerObservableAction.text,/柳桥/);

// Earlier gestures can influence the meaning of an otherwise identical later gesture.
const routeThenBag=ride(start(0),'bag','route','bag');
const windowThenBag=ride(start(0),'bag','window','bag');
assert.equal(routeThenBag.position,'standing');
assert.equal(windowThenBag.position,'seated');
assert.doesNotMatch(JSON.stringify(G.npcContext(routeThenBag,'stand')),/给他让路|路线图上的柳桥/);
const missedQuestion=ride(routeThenBag,'stand','ask');
assert.equal(missedQuestion.lastDecision.actionId,'miss');
assert.equal(missedQuestion.ticket,'floor');
assert.equal(missedQuestion.pending.actions[0].id,'pin');
