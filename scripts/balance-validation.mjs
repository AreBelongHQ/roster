import {readFileSync} from 'node:fs';

const schema = JSON.parse(readFileSync(new URL('../roster_balance.schema.json', import.meta.url), 'utf8'));
const {baseStats, ability, hero} = schema.$defs;
const floatMax = schema.$defs.float.maximum;
const lowestPositive = schema.$defs.positive.minimum;
const slotKeys = ability.properties.key.enum;
const patterns = ability.properties.pattern.enum;
const buffs = ability.if.properties.pattern.enum;
const stableId = new RegExp(hero.properties.id.pattern);
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Offline structural and cross-row checks. The private importer also checks native identities. */
export function validateBalance(data) {
  const errors = [];
  function fields(value, path, definition) {
    if (!isObject(value)) {
      errors.push(`${path}: expected an object`);
      return false;
    }
    for (const field of Object.keys(value)) {
      if (!Object.hasOwn(definition.properties, field)) errors.push(`${path}.${field}: unknown field`);
    }
    for (const field of definition.required) {
      if (!Object.hasOwn(value, field)) errors.push(`${path}.${field}: missing field`);
    }
    return true;
  }
  function number(value, path, rule) {
    if (rule.type === 'integer') {
      if (!Number.isInteger(value) || value < rule.minimum || value > rule.maximum) {
        errors.push(`${path}: expected a whole number from ${rule.minimum} through ${rule.maximum}`);
      }
      return;
    }
    const minimum = rule.minimum ?? (rule.$ref === '#/$defs/positive' ? lowestPositive :
      rule.$ref === '#/$defs/nonnegative' ? 0 : -floatMax);
    if (!Number.isFinite(value) || value < minimum || value > (rule.maximum ?? floatMax)) {
      errors.push(`${path}: outside the supported numeric range`);
    }
  }
  if (!fields(data, 'balance', schema)) return errors;
  if (data.$schema !== schema.properties.$schema.const) errors.push('balance.$schema: expected ./roster_balance.schema.json');
  if (data.schemaVersion !== schema.properties.schemaVersion.const) errors.push('balance.schemaVersion: unsupported version');
  number(data.balanceVersion, 'balance.balanceVersion', schema.properties.balanceVersion);
  if (!Array.isArray(data.heroes) || data.heroes.length === 0) return [...errors, 'heroes: expected at least one playable hero'];
  const ids = new Set();
  for (const [index, row] of data.heroes.entries()) {
    const path = `heroes[${index}]`;
    if (!fields(row, path, hero)) continue;
    if (typeof row.id !== 'string' || !stableId.test(row.id)) errors.push(`${path}.id: expected a lowercase stable hero ID`);
    if (ids.has(row.id)) errors.push(`${path}.id: duplicate hero ID ${row.id}`);
    ids.add(row.id);
    const tuning = row.spellTuning;
    const start = errors.length;
    if (row.id === 'ashveil') {
      if (fields(tuning, `${path}.spellTuning`, schema.$defs.ashveil)) {
        for (const [key, rule] of Object.entries(schema.$defs.ashveil.properties)) {
          number(tuning[key], `${path}.spellTuning.${key}`, rule);
        }
      }
    } else if (Object.hasOwn(row, 'spellTuning')) {
      errors.push(`${path}.spellTuning: only supported for ashveil`);
    }
    if (fields(row.baseStats, `${path}.baseStats`, baseStats)) {
      for (const [key, rule] of Object.entries(baseStats.properties)) {
        number(row.baseStats[key], `${path}.baseStats.${key}`, rule);
      }
    }
    if (!Array.isArray(row.abilities) || row.abilities.length !== slotKeys.length) {
      errors.push(`${path}.abilities: expected one ability for each of Q, W, E and R`);
      continue;
    }
    for (const [slot, spec] of row.abilities.entries()) {
      const at = `${path}.abilities[${slot}]`;
      if (!fields(spec, at, ability)) continue;
      if (spec.key !== slotKeys[slot]) errors.push(`${at}.key: expected ${slotKeys[slot]}`);
      if (typeof spec.name !== 'string' || !spec.name.trim()) errors.push(`${at}.name: expected a non-empty ability name`);
      if (!patterns.includes(spec.pattern)) errors.push(`${at}.pattern: unknown ability pattern`);
      for (const key of ['cooldownSeconds', 'manaCost']) number(spec[key], `${at}.${key}`, ability.properties[key]);
      if (buffs.includes(spec.pattern)) {
        if (Object.hasOwn(spec, 'basePower')) errors.push(`${at}.basePower: ${spec.pattern} does not use a power value`);
      } else {
        number(spec.basePower, `${at}.basePower`, ability.properties.basePower);
      }
    }
    if (row.id === 'ashveil' && errors.length === start) {
      const [q, w, e, r] = row.abilities;
      // Use the same single-precision values and intermediate operations as Unreal.
      const f = Math.fround;
      const t = Object.fromEntries(Object.entries(tuning).map(([key, value]) => [key, f(value)]));
      const reject = reason => errors.push(`${path}.spellTuning: ${reason}`);
      for (const spell of [q, w, r]) {
        number(spell.basePower, `${path}.${spell.key}.basePower`, schema.$defs.ashveilDamage.properties.basePower);
      }
      if (e.basePower !== 0) reject('E is a non-damaging blink');
      if (t.eMinimumTravelCm >= t.eRangeCm) reject('E minimum must be shorter than its range');
      const travel = f(t.qRangeCm / t.qSpeedCmPerSecond);
      if (travel < 0.05 || travel > 5) reject('Q flight must take 0.05 to 5 seconds');
      const step = f(1 / t.fieldUpdatesPerSecond);
      if (step > t.damagePeriodSeconds) reject('field updates must keep up with damage');
      for (const field of ['wDurationSeconds','rDurationSeconds']) {
        const count = f(t[field] / t.damagePeriodSeconds);
        if (Math.round(count) < 1 || Math.round(count) > 64 || Math.abs(count - Math.round(count)) > 1e-5)
          reject(`${field} requires 1 to 64 whole damage periods`);
      }
      const finalR = f(f(r.cooldownSeconds) - 2 * t.rCooldownReductionSecondsPerRank);
      if (f(q.cooldownSeconds) <= t.qWindupSeconds || f(w.cooldownSeconds) <= t.wWindupSeconds ||
          finalR <= t.rWindupSeconds)
        reject('cooldown must exceed windup at every rank');
      if (f(w.cooldownSeconds) < f(t.wDurationSeconds + step) || finalR < f(t.rDurationSeconds + step))
        reject('W and R cooldowns must leave one update after their fields expire');
      if (f(f(e.cooldownSeconds) * f(1 - 4 * t.eCooldownReductionPerRank)) < 0.1)
        reject('E cooldown must remain at least 0.1 seconds at rank five');
    }
  }
  return errors;
}
