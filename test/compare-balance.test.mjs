import assert from 'node:assert/strict';
import {test} from 'node:test';
import {compareBalance} from '../scripts/compare-balance.mjs';

const base = {
  schemaVersion: 1, balanceVersion: 1,
  heroes: ['hesper', 'varken'].map(id => ({
    id, baseStats: {attackDamage: 84},
    abilities: [{key: 'Q', cooldownSeconds: 6.5}, {key: 'W', manaCost: 60}],
  })),
};

test('the first catalog starts at version one', () => {
  assert.match(compareBalance(null, base)[0], /2 playable heroes/);
  assert.throws(() => compareBalance(null, {...base, balanceVersion: 2}));
});

test('spell tuning additions, updates and removals require a version and appear in the review', () => {
  const old = {schemaVersion: 2, balanceVersion: 3, heroes: [{...base.heroes[0], id: 'ashveil',
    spellTuning: {qRangeCm: 900, eRangeCm: 425}}]};
  const next = structuredClone(old);
  next.heroes[0].spellTuning = {qRangeCm: 950, wSlowFraction: 0.3};
  assert.throws(() => compareBalance(old, next), /Expected balanceVersion 4/);
  next.balanceVersion++;
  assert.deepEqual(compareBalance(old, next), ['Balance version 4',
    'ashveil.spellTuning.eRangeCm   425 → (absent)',
    'ashveil.spellTuning.qRangeCm   900 → 950',
    'ashveil.spellTuning.wSlowFraction   (absent) → 0.3']);
});

test('reordering heroes or abilities produces no tuning differences', () => {
  const head = structuredClone(base);
  head.heroes.reverse();
  head.heroes[0].abilities.reverse();
  assert.deepEqual(compareBalance(base, head), ['Balance version 1', 'No tuning changes.']);
  assert.throws(() => compareBalance(base, {...head, balanceVersion: 2}));
});

test('a balance patch names the affected hero and ability and advances once', () => {
  const head = structuredClone(base);
  head.heroes[0].abilities[0].cooldownSeconds = 7;
  assert.throws(() => compareBalance(base, head), /Expected balanceVersion 2/);
  head.balanceVersion = 2;
  assert.deepEqual(compareBalance(base, head), ['Balance version 2', 'hesper.Q.cooldownSeconds   6.5 → 7']);
});

test('hero additions and removals appear by stable ID', () => {
  const [removed, ...kept] = base.heroes;
  const changed = {...base, balanceVersion: 2, heroes: [...kept, {...removed, id: 'orren'}]};
  const report = compareBalance(base, changed).join('\n');
  assert.match(report, /hesper\.baseStats\.attackDamage   84 → \(absent\)/);
  assert.match(report, /orren\.baseStats\.attackDamage   \(absent\) → 84/);
});
