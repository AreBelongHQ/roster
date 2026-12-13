# Propose a hero balance change

Edit [roster_balance.json](roster_balance.json) to tune a playable hero. The stable hero ID and ability key connect each value to the Windows game and its dedicated server. A tuning patch can ship without generating a character model or pinning another IPFS package.

## What you can tune

| Field | Meaning in a match |
| --- | --- |
| `maxHealth`, `maxMana` | The hero’s level-one health and mana capacities before items. |
| `healthRegenPerSecond`, `manaRegenPerSecond` | Points restored per second. |
| `armor`, `attackDamage` | Base armor and basic attack damage. Mitigation can change the damage a target receives. |
| `attackRangeCm`, `moveSpeedCmPerSecond` | Basic attack range in centimetres and base movement speed in centimetres per second. |
| `attackIntervalSeconds` | Seconds between basic attacks. A smaller value gives the hero more attacks over time. |
| `bountyGold` | Base gold awarded to the killer when this hero dies. |
| `cooldownSeconds`, `manaCost` | Rank-one cooldown and mana spent for a Q, W, E or R cast. |
| `basePower` | Rank-one damage for offensive abilities or healing for Rally. Guard and Haste use duration and fixed buff effects, so their rows omit this field. |

Hero IDs and Q/W/E/R slots identify what is being tuned. The ability name and pattern identify the matching implementation. Changing how a spell targets, moves, or applies an effect needs a corresponding gameplay change. Item prices, creep rewards, towers and jungle objectives belong to their respective systems.

The first version preserves tuning for ten playable heroes. Character packages have an independent publication schedule. A hero can have a playable balance entry before its public asset package ships, and a published character can receive its first balance entry when it becomes playable. Use [roster.json](roster.json) for character CIDs and [world-assets.json](world-assets.json) for ward and courier CIDs.

## Madame Ashveil

Schema 2 adds `spellTuning` to the `ashveil` row. Balance 3 carries forward the existing values for all 11 heroes. The block is required for Madame and reserved for her kit. This keeps the behavior of other heroes unchanged. Use the [schema](roster_balance.schema.json) for the accepted range of each value.

| Gameplay | Fields and units |
| --- | --- |
| Defense | `magicResistance` gives the resistance rating before items. |
| Gilded Curse | `curseThreshold` counts hits. `curseDurationSeconds` sets the mark lifetime and `curseBurstSeconds` the burst visual. Damage starts at `curseBaseDamage` and adds `curseDamagePerLevel` for each level after one. |
| Royal Decree | `qRangeCm`, `qRadiusCm` and `qSpeedCmPerSecond` define the swept bolt. `qPowerPerRank` adds damage for each rank above one. `qBonusAttackRatio` multiplies bonus attack damage. Flight must take 0.05 to 5 seconds. |
| Velvet Haze | `wRangeCm` measures reach to the center and `wRadiusCm` measures the field. `wDurationSeconds` sets its lifetime. `wSlowFraction` of 0.3 slows movement by 30%. `wPowerPerRank` adds damage to each pulse per additional rank. |
| Vanishing Act | `eRangeCm`, `eLandingRadiusCm` and `eMinimumTravelCm` describe the blink preview and travel limits. The destination still has to clear collision. Keep minimum travel below range and E power at zero. `eCooldownReductionPerRank` subtracts a fraction of the base cooldown per extra rank. Rank five must retain at least 0.1 seconds. |
| The Final Decree | `rRangeCm`, `rRadiusCm` and `rDurationSeconds` define the vortex. `rPullCmPerSecond` controls inward movement. Each additional rank adds `rPowerPerRank` to each pulse and removes `rCooldownReductionSecondsPerRank` seconds from recharge. |
| Cast timing | `qWindupSeconds`, `wWindupSeconds` and `rWindupSeconds` set the time to release. The cast animation follows that timing. Each cooldown must exceed its windup at every rank. Q, W and R require positive base power. |
| Fields | `damagePeriodSeconds` spaces pulses. `fieldUpdatesPerSecond` controls how frequently the server samples occupants. Both fields must fit 1 to 64 whole pulse periods with at least one sample per period. Leave at least one update between field duration and the shortest cooldown. |

A field deals damage when it opens and skips the expiry instant. For example, a five-second haze with a half-second period deals ten pulses to a target that stays inside. The contribution check rounds timing calculations to the game's single-precision values. Client and server builds need the same reviewed snapshot and a schema 2 importer.

## Open a pull request

1. Fork the repository and edit the values for the affected hero. Increase the top-level `balanceVersion` by one for the whole patch. Leave `schemaVersion` at its current value when editing numbers.
2. Describe the gameplay problem, the previous and proposed values, and what players should experience. Include the match situation or playtest result that led to the change. For example, if Hesper’s Mournflight allows too much lane pressure, you could propose raising its rank-one cooldown from 6.5 to 7 seconds and compare how often she can cast during a creep wave.
3. Run the checks below with Node 24. Open a pull request against `main`. GitHub Actions checks the data and shows the old and new values by hero and ability in the workflow summary.

```sh
node scripts/validate-balance.mjs
node --test test/*.test.mjs
```

To preview the same comparison locally after fetching the upstream base branch, run `node scripts/compare-balance.mjs <full-base-commit-sha>`. If another balance patch merges first, update your branch and advance from the new base version.

## When players get a patch

Maintainers review the proposal and its playtest evidence. The game release imports the reviewed catalog and compiles the same snapshot into the client and server. Matches keep the rules shipped with their build, including during a GitHub update or an outage. A merged pull request reaches players when that game update is deployed. To revert a balance decision, restore the previous numbers in a new version so the rollback is visible in Git history.
