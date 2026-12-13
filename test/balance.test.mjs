import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {validateBalance} from '../scripts/balance-validation.mjs';

const baseline = JSON.parse(readFileSync(new URL('../roster_balance.json', import.meta.url), 'utf8'));
const copy = () => structuredClone(baseline);
const first = () => copy().heroes[0];
const skill = (data, pattern) => data.heroes.flatMap(hero => hero.abilities).find(ability => ability.pattern === pattern);
function rejects(edit, message) {
  const data = copy();
  edit(data);
  assert.ok(validateBalance(data).some(error => message.test(error)), String(message));
}

test('playable balance validates independently of IPFS package registration', () => {
  assert.deepEqual(validateBalance(baseline), []);
  const hero = first();
  hero.id = 'test-playable';
  assert.deepEqual(validateBalance({...baseline, heroes: [hero]}), []);
});

test('hero IDs and ability slots are stable and unique within their scope', () => {
  rejects(x => x.heroes.push(x.heroes[0]), /duplicate hero ID/);
  rejects(x => { x.heroes[0].id = 'New Hero'; }, /lowercase stable/);
  rejects(x => x.heroes[0].abilities.reverse(), /expected Q/);
  rejects(x => x.heroes[0].abilities.pop(), /each of Q, W, E and R/);
});

test('only declared fields, patterns and versions are accepted', () => {
  rejects(x => { x.heroes[0].baseStats.speed = 600; }, /speed: unknown/);
  rejects(x => { delete x.heroes[0].baseStats.maxMana; }, /maxMana: missing/);
  rejects(x => { x.heroes[0].abilities[0].pattern = 'Unknown'; }, /unknown ability pattern/);
  rejects(x => { x.heroes[0].abilities[0].name = ' '; }, /non-empty ability name/);
  for (const invalid of [0, 1.1, 2147483648]) {
    rejects(x => { x.balanceVersion = invalid; }, /balanceVersion/);
  }
  rejects(x => { x.schemaVersion = 1; }, /schemaVersion/);
});

test('Ashveil combat rules are complete, exclusive and type checked', () => {
  const ash = x => x.heroes.find(row => row.id === 'ashveil');
  rejects(x => { delete ash(x).spellTuning; }, /spellTuning/);
  rejects(x => { x.heroes[0].spellTuning = ash(x).spellTuning; }, /only supported/);
  rejects(x => { ash(x).spellTuning.extra = 1; }, /unknown field/);
  for (const key of Object.keys(ash(baseline).spellTuning)) {
    rejects(x => { delete ash(x).spellTuning[key]; }, /missing field/);
    rejects(x => { ash(x).spellTuning[key] = false; }, /whole number|numeric range/);
  }
  for (const [key, value] of [['wSlowFraction', 1], ['curseThreshold', 2.5], ['qSpeedCmPerSecond', 0],
    ['fieldUpdatesPerSecond', 0], ['rPullCmPerSecond', 0], ['wSlowFraction', 0],
    ['rWindupSeconds', 2], ['qWindupSeconds', .05], ['curseThreshold', 6]]) {
    rejects(x => { ash(x).spellTuning[key] = value; }, /whole number|numeric range/);
  }
});

test('Ashveil cannot tune a missed pulse, discarded cast or unreachable blink', () => {
  const ash = x => x.heroes.find(row => row.id === 'ashveil');
  const set = (edit, expected) => rejects(x => Object.assign(ash(x).spellTuning, edit), expected);
  set({wDurationSeconds: 4.2}, /whole damage periods/);
  set({damagePeriodSeconds: 0.1, fieldUpdatesPerSecond: 5}, /field updates/);
  set({damagePeriodSeconds: 0.1, rDurationSeconds: 12}, /whole damage periods/);
  set({qSpeedCmPerSecond: 100}, /flight/);
  set({eMinimumTravelCm: 425}, /minimum/);
  set({eMinimumTravelCm: 424.999999}, /minimum/);
  set({wDurationSeconds: 14}, /expire/);
  set({rCooldownReductionSecondsPerRank: 48}, /expire/);
  set({rCooldownReductionSecondsPerRank: 50}, /windup/);
  rejects(x => { ash(x).abilities[0].cooldownSeconds = 0.25; }, /windup/);
  rejects(x => { ash(x).abilities[0].cooldownSeconds = 0.270000001; }, /windup/);
  for (const slot of [0, 1, 3]) {
    rejects(x => { ash(x).abilities[slot].basePower = 0; }, /basePower/);
    rejects(x => { ash(x).abilities[slot].basePower = 100001; }, /basePower/);
  }
  rejects(x => { ash(x).abilities[2].basePower = 1; }, /non-damaging/);
  const alternative = copy();
  Object.assign(ash(alternative).spellTuning, {wDurationSeconds: 4.5, curseThreshold: 4, qBonusAttackRatio: 0.7});
  assert.deepEqual(validateBalance(alternative), []);
});

test('numbers fit their engine field type and valid game domain', () => {
  for (const value of [null, '100', Infinity, 3.5e38, NaN, 0, 1e-50]) {
    rejects(x => { x.heroes[0].baseStats.maxHealth = value; }, /maxHealth/);
  }
  for (const value of [-1, 2147483648, 2.5]) {
    rejects(x => { x.heroes[0].baseStats.bountyGold = value; }, /bountyGold/);
  }
  rejects(x => { x.heroes[0].baseStats.attackIntervalSeconds = 0; }, /attackIntervalSeconds/);
  rejects(x => { x.heroes[0].abilities[0].manaCost = -1; }, /manaCost/);
  const data = copy();
  data.heroes[0].baseStats.armor = -5;
  data.heroes[0].abilities[0].manaCost = 0;
  assert.deepEqual(validateBalance(data), []);
});

test('Rally and offensive casts require rank-one power, while personal buffs omit it', () => {
  for (const pattern of ['Rally', 'Line']) {
    rejects(x => { delete skill(x, pattern).basePower; }, /basePower/);
  }
  for (const pattern of ['Guard', 'Haste']) {
    rejects(x => { skill(x, pattern).basePower = 0; }, /does not use a power value/);
  }
});
