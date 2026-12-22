const assert = require('node:assert/strict');
const zh = require('./dist/game.js');
const en = require('./dist/game.en.js');
assert.equal(en.VERSION, zh.VERSION, 'Regenerate the English edition after editing the game.');

const ids = options => options.map(x => x.id);
function checkEnglish(value) {
  const leaked = JSON.stringify(value).match(/[\u3400-\u9fff]+/u);
  if (leaked) assert.fail('Untranslated text in English edition: ' + leaked[0]);
}
function state(s) {
  const q = s.pending, r = s.lastDecision;
  return {
    seed: s.seed, profile: s.profile.id, stop: s.profile.stop, turn: s.turn,
    position: s.position, playerPosition: s.playerPosition, ticket: s.ticket,
    impression: s.impression, source: s.impressionSource, lookUsed: s.lookUsed,
    done: s.done, ending: s.ending?.kind, history: s.history.length,
    observed: r.noticed, move: r.actionId, options: ids(r.actionOptions),
    ideas: r.interpretations.map(i => [i.id, i.meaning]), chosen: r.interpretation.id,
    guesses: r.predictions.map(p => [p.id, p.behavior]), forecast: r.prediction.id,
    station: q?.station, time: q?.time, trace: !!q?.trace, echo: !!q?.echo, detail: !!q?.detail,
    actions: q && ids(q.actions), readings: q && ids(q.predictions)
  };
}

let transitions = 0;
const detailTurns = new Set(), endings = new Set();
for (const seed of [0, 1, 2]) {
  const raw = en.initial(seed);
  checkEnglish(en.npcContext(raw));
  assert.equal(en.npcContext(raw).language, 'en');
  const a = zh.applyOpening(zh.initial(seed)), b = en.applyOpening(raw);
  assert.deepEqual(state(a), state(b));
  checkEnglish(b);
  let pairs = [[a, b]];
  while (pairs.length) {
    const queue = new Map();
    for (const [z, e] of pairs) {
      // Spend the second look at a different point on each ride.
      const look = z.turn === seed * 3;
      if (look) {
        assert.ok(z.pending.detail && e.pending.detail);
        detailTurns.add(z.turn);
      }
      const first = look ? 'p0' : null;
      const reading = look ? 'p1' : z.pending.predictions[0]?.id ?? null;
      for (const id of ids(z.pending.actions)) {
        const cz = zh.npcContext(z, id), ce = en.npcContext(e, id);
        assert.equal(ce.language, 'en');
        checkEnglish(ce);
        assert.deepEqual(zh.legalReactions(cz), en.legalReactions(ce));
        const x = zh.step(z, reading, id, null, first);
        const y = en.step(e, reading, id, null, first);
        assert.deepEqual(state(x), state(y));
        checkEnglish(y);
        const event = y.history.at(-1);
        assert.equal(event.firstReading?.id ?? null, first);
        assert.equal(event.prediction?.id ?? null, reading);
        assert.equal(event.detail, look ? e.pending.detail : null);
        transitions++;
        if (x.done) {
          endings.add(x.ending.kind);
        } else {
          const key = [x.turn, x.ticket, x.position, x.playerPosition, x.impression, x.impressionSource,
            x.lastDecision.actionId, x.lastDecision.noticed, x.lookUsed].join('/');
          queue.set(key, [x, y]);
        }
      }
    }
    pairs = [...queue.values()];
  }
}
assert.deepEqual([...detailTurns].sort(), [0, 3, 6]);
assert.deepEqual([...endings].sort(), ['apart', 'contact']);
console.log('中英文状态、完整复盘及候选菜单一致，共 ' + transitions + ' 次转换。');
