# AreBelong roster

**Open AreBelong characters, wards and couriers**

The [character roster](roster.json) indexes heroes. The [world asset catalog](world-assets.json)
indexes vision wards, detection wards and couriers. Each model has its own IPFS package.
To add a ward or courier, follow the [world asset contribution guide](WORLD_ASSETS.md).

Want to help keep a package available? Use [megaPin](https://github.com/AreBelongHQ/megaPin) to browse the catalogue and pin a hero, ward or courier on your own IPFS node. Participation is optional.

The [hero balance catalog](roster_balance.json) holds the playable heroes’ combat stats
and ability tuning. To propose a buff or nerf, follow the [balance guide](BALANCE.md).

The [public character package index](character-packages.json) covers the creator
roster and playable heroes. It includes [Madame Ashveil](https://www.arebelong.com/madame-ashveil),
a display-only collaboration with [@WDefook](https://x.com/WDefook).
Read the [Pinata workflow](CHARACTER_PACKAGES.md) for manifest links, artist credit
and checks. Review the individual package and file notices before reuse.

## Make a contribution

1. Publish and pin your character package to IPFS, with `manifest.json` at its root.
2. Edit [character-packages.json](character-packages.json) in your fork. For a community
   package, update [roster.json](roster.json) with the same ID and CID.
3. Open a pull request to `main` with a summary, asset authors/credit, reuse terms
   and known limitations. Jorge approves external PRs before they merge.

Read **[the contribution guide](CONTRIBUTING.md)** for the full process and
**[the package reference](PACKAGE.md)** for the content the website understands.

`heroes` order controls the gallery and inspector. `featured` selects three
curated homepage heroes. The most recently appended hero appears first as
**Latest arrival**. Each appears once, for up to four stages. Append new hero IDs
and update revised CIDs in place. Character assets and metadata live in IPFS.
The schema is [roster.schema.json](roster.schema.json).

## Validate locally

Use Node 24; there are no dependencies to install:

```sh
node scripts/validate-roster.mjs
node scripts/validate-world-assets.mjs
node scripts/validate-balance.mjs
node scripts/validate-character-packages.mjs
node --test test/*.test.mjs
```

GitHub Actions runs these checks on pull requests and pushes to `main`. These are
offline checks; reviewers also verify the IPFS package and asset reuse terms.

## Website publication

The site uses a reviewed snapshot of this repository. After merge, a maintainer
imports the commit and deploys the website. A merge does not publish immediately.
See the [deployed roster](https://www.arebelong.com/roster.json) and its
[source commit record](https://www.arebelong.com/roster-source.json).

Individual assets retain their authorship and package-specific reuse terms.
Submitting a CID does not transfer ownership or establish rights to third-party assets.
