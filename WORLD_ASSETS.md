# Submit a ward or courier

Add your package CID to [world-assets.json](world-assets.json) under `wards` or `couriers`. Use a stable lowercase ID such as `trail-lantern`. When updating an existing design, retain its ID and replace its CID in place.

## Prepare the directory

| File at the root | Contents |
| --- | --- |
| `manifest.json` | Identity, role, author credit, reuse terms and file checksums |
| `model.glb` | A self-contained glTF 2.0 model with embedded geometry and any textures |
| `preview.png` | A clear render of the model |

Use the published packages in the catalog as working examples. Open `https://ipfs.io/ipfs/<cid>/manifest.json` to inspect one. The manifest format is defined in [world-asset-package.schema.json](world-asset-package.schema.json). Use `kind: ward` with role `vision` or `detection`, or `kind: courier` with role `delivery`. Set `id` to the exact ID you intend to submit. Record each file's byte length and lowercase SHA-256. Credit every author required by the asset's reuse terms.

## Open a pull request

1. Check your local package from a checkout of this repository using Node 24. For example, run `node scripts/validate-world-assets.mjs --package /path/to/trail-lantern ward trail-lantern`. For a courier, pass `courier` and its ID.
2. Pin the **directory** on public IPFS. Fetch all three files from a public gateway using the directory CID. Keep the package pinned so other players and maintainers can retrieve it.
3. Fork the repository. Edit one entry in [world-assets.json](world-assets.json) with the fields `id` and `cid`. Paste the bare lowercase CIDv1 directory identifier. Give alternate skins separate IDs if each should be downloadable individually.
4. Run `node scripts/validate-world-assets.mjs` and `node --test test/*.test.mjs`. Push your branch and [open a pull request to main](https://github.com/AreBelongHQ/roster/compare). Include a manifest link, preview link, creator credit, reuse terms and a short description of the change.

Pull requests run offline catalog checks. Reviewers fetch and inspect the GLB and PNG, confirm identity and file hashes, and review rights before merging. The Unreal game ships reviewed models in versioned releases. A catalog entry does not install third-party code or change ward detection, courier deliveries or other match rules.
