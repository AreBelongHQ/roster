import {readFile} from 'node:fs/promises';
import {validateBalance} from './balance-validation.mjs';

try {
  const balance = JSON.parse(await readFile(new URL('../roster_balance.json', import.meta.url), 'utf8'));
  const errors = validateBalance(balance);
  if (errors.length) throw new Error(errors.join('\n'));
  const abilities = balance.heroes.reduce((count, hero) => count + hero.abilities.length, 0);
  console.log(`Balance v${balance.balanceVersion} passed for ${balance.heroes.length} playable heroes and ${abilities} abilities.`);
} catch (error) {
  console.error(`Balance validation failed:\n${error.message}`);
  process.exitCode = 1;
}
