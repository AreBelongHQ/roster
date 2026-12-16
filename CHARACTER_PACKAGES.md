# Find a character on IPFS

[character-packages.json](character-packages.json) tracks creator packages and public
showcases, including characters that appear only in the playable roster. The
`pending` list records existing holds. Never substitute a local hash or a dummy
CID for a verified public pin.

[Meet Madame Ashveil](https://www.arebelong.com/madame-ashveil) · [Public manifest](https://arebelong.mypinata.cloud/ipfs/bafybeifi4kx3zex3ayybdfim3inavefkg3qb55hk2ylibtukngf4kw5ody/manifest.json) · [Original design by @WDefook](https://x.com/WDefook)

Madame’s approved edition is for viewing only. It includes her published portrait,
animated idle, profile, abilities and credits. Her source design and game model
are private. For browser links use the manifest or the reveal page. The Pinata
shared domain can reject HTML navigation even when a script reports HTTP 200.

## Two kinds of release

- **community** matches an entry in [roster.json](roster.json) exactly. Read the
  package notice and the individual file terms before reuse. Where notices differ,
  ask the contributors before redistributing. Existing packages can be incomplete.
- **display-only** is a credited public profile. Keep these releases out of the
  community download viewer. An IPFS pin gives no additional rights.

## Add or update a character

1. Confirm public distribution permission for every included file and credit the
   artist. Use only approved renders for showcases. Exclude design sources, game
   files, private paths, account data and credentials. Check the directory itself,
   including undeclared files and embedded metadata, before pinning.
2. Pin a public directory with `manifest.json` at the root. For a showcase use
   Madame's manifest as the example. Include the stable gameplay ID, display-only
   edition, rights, credit, portrait, and exact sizes and SHA-256 digests of the
   images and README. Use plain filenames. A contributor can propose a CID without
   any access to the project account.
3. Add the ID, bare directory CID, edition, exact credit, notice filename and
   SHA-256 of the original manifest bytes to `character-packages.json`. A community
   release also updates `roster.json`. For a first playable entry, use the same ID
   as `roster_balance.json`. The offline CI check rejects new heroes with no record.
4. Run `node scripts/validate-character-packages.mjs` and
   `node --test test/*.test.mjs`. Run `node scripts/validate-character-packages.mjs --gateway`
   to check manifest hashes and identities. Open the public links in a browser.
   Include the manifest, attribution, rights evidence and limitations in the PR.
5. Before release, the maintainer verifies the reviewed directory locally, compares
   its CID, and checks the project's Pinata public record with
   `node scripts/validate-character-packages.mjs --pinata` in a trusted checkout
   using a local read-only `PINATA_JWT_ACCESS_TOKEN`. This optional network check
   contacts the fixed Pinata API only for pins and uses no credentials on the gateway.
   Never expose secrets to PR code, logs or CI. Check every file on a new package
   separately. Jorge reviews and approves external PRs before merge.

The online checks are read-only and do not run on untrusted pull requests. A
successful check establishes availability at check time. Each content revision
needs a fresh CID, digest and rights review. Keep existing package links until the
replacement is verified.
