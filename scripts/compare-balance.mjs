import {execFileSync} from 'node:child_process';
import {appendFileSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

// Use stable IDs so reordering heroes or ability slots produces no tuning changes.
function fields(catalog) {
  const rows = new Map([['schemaVersion', catalog.schemaVersion]]);
  for (const hero of catalog.heroes) {
    for (const [field, value] of Object.entries(hero.baseStats)) {
      rows.set(`${hero.id}.baseStats.${field}`, value);
    }
    for (const [field, value] of Object.entries(hero.spellTuning ?? {})) {
      rows.set(`${hero.id}.spellTuning.${field}`, value);
    }
    for (const {key, ...values} of hero.abilities) {
      for (const [field, value] of Object.entries(values)) {
        rows.set(`${hero.id}.${key}.${field}`, value);
      }
    }
  }
  return rows;
}

export function compareBalance(base, head) {
  if (!base) {
    if (head.balanceVersion !== 1) throw new Error('Start the catalog at balanceVersion 1.');
    return [`Initial balance version 1 with ${head.heroes.length} playable heroes.`];
  }
  const before = fields(base);
  const after = fields(head);
  const changes = [];
  for (const field of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    if (before.get(field) === after.get(field)) continue;
    const display = map => map.has(field) ? JSON.stringify(map.get(field)) : '(absent)';
    changes.push(`${field}   ${display(before)} → ${display(after)}`);
  }
  const expected = base.balanceVersion + (changes.length ? 1 : 0);
  if (head.balanceVersion !== expected) {
    throw new Error(`Expected balanceVersion ${expected} when comparing with version ${base.balanceVersion}.\n` + changes.join('\n'));
  }
  return [`Balance version ${head.balanceVersion}`, ...(changes.length ? changes : ['No tuning changes.'])];
}

function main() {
  const baseCommit = process.argv[2];
  if (!/^[0-9a-f]{40}$/.test(baseCommit ?? '')) throw new Error('Pass the full base commit SHA.');
  const directory = fileURLToPath(new URL('../', import.meta.url));
  const git = args => execFileSync('git', args, {cwd: directory, encoding: 'utf8'}).trim();
  const path = 'roster_balance.json';
  const base = git(['ls-tree', '--name-only', baseCommit, '--', path])
    ? JSON.parse(git(['show', `${baseCommit}:${path}`]))
    : null;
  const head = JSON.parse(readFileSync(resolve(directory, path), 'utf8'));
  const report = compareBalance(base, head).join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const escaped = report.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Hero balance\n\n<pre>${escaped}</pre>\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
