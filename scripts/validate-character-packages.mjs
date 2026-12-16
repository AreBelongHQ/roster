import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

export const gateway = cid => 'https://arebelong.mypinata.cloud/ipfs/' + cid + '/manifest.json';
const validId = /^[a-z][a-z0-9_-]{0,63}$/;
const directory = /^bafybei[a-z2-7]{51}[aeimquy4]$/;
const fields = (record, expected) => assert.deepEqual(Object.keys(record).sort(), expected.split(' ').sort());
const label = text => typeof text === 'string' && text.length <= 200 && text.trim() && !/[\x00-\x1f<>]/.test(text);
const same = (a,b) => typeof a === 'string' && a === b;
export function validate(index, roster, balance) {
  fields(index, 'version packages pending');
  assert.equal(index.version, 1);
  assert.ok(Array.isArray(index.packages) && Array.isArray(index.pending));
  const registered = new Map(roster.heroes.map(h => [h.id,h.cid]));
  const required = new Set([...registered.keys(), ...balance.heroes.map(h => h.id)]);
  const ids = new Set(), cids = new Set();
  function claim(id) {
    assert.ok(typeof id === 'string' && validId.test(id) && !ids.has(id), 'Missing, invalid or duplicate character ID');
    ids.add(id);
  }
  for (const row of index.packages) {
    fields(row, 'id cid edition credit notice manifestSha256');
    claim(row.id);
    assert.ok(typeof row.cid === 'string' && directory.test(row.cid) && !cids.has(row.cid), 'Invalid or duplicate CID for ' + row.id);
    cids.add(row.cid);
    assert.ok(typeof row.manifestSha256 === 'string' && /^[0-9a-f]{64}$/.test(row.manifestSha256), 'Manifest digest required for ' + row.id);
    assert.ok(label(row.credit), 'Credit required for ' + row.id);
    if (registered.has(row.id)) {
      assert.equal(row.cid, registered.get(row.id), 'Update both indexes for ' + row.id);
      assert.equal(row.edition,'community');
      assert.ok(['README.md','CREDITS.txt'].includes(row.notice));
    } else {
      assert.equal(row.edition,'display-only');
      assert.equal(row.notice,'manifest.json');
    }
    if (row.id === 'ashveil') {
      assert.equal(row.edition,'display-only');
      assert.equal(row.credit,'Original character design by @WDefook');
    }
  }
  // Only the original holds may be carried. Newly playable heroes must have a package.
  for (const row of index.pending) {
    fields(row,'id reason');
    claim(row.id);
    assert.ok(['torvak','zylg','cassia','veskar'].includes(row.id) && !registered.has(row.id) && label(row.reason),'Unexpected publication hold');
  }
  for (const id of required) assert.ok(ids.has(id),'Missing character package for ' + id);
  assert.ok(ids.has('ashveil') && ids.has('zylg'), 'Preserve the partner and additional released character records');
}
export function checkManifest(row, bytes) {
  assert.equal(createHash('sha256').update(bytes).digest('hex'), row.manifestSha256, 'Unexpected manifest for ' + row.id);
  const doc = JSON.parse(bytes.toString('utf8'));
  if (row.edition === 'community') {
    if (doc.schema === 'arebelong-moba-character-prototype/1') {
      assert.equal(row.id,'gatekeeper');
      assert.equal(doc.character,'Gatekeeper');
    } else {
      assert.equal(doc.schema,'cinder-moba-hero-package');
      assert.equal(doc.hero.id,row.id);
    }
    return;
  }
  assert.equal(doc.schema,'arebelong-character-showcase/1');
  assert.equal(doc.hero.id,row.id);
  assert.equal(doc.edition,'display-only');
  assert.ok(label(doc.rights) && doc.rights.startsWith('For viewing only.'));
  assert.ok(doc.credits.some(c => label(c.name) && (same(row.credit,c.name) || same(row.credit,c.role+' by '+c.name))));
  if (row.id === 'ashveil') assert.ok(doc.credits.some(c => c.name === '@WDefook' && c.url === 'https://x.com/WDefook' && c.role === 'Original character design'));
  const paths = new Set();
  for (const f of doc.files) {
    assert.ok(typeof f.path === 'string' && /^(README\.md|art\/[a-z0-9_-]+\.(webp|png|jpg))$/.test(f.path) && !paths.has(f.path));
    assert.ok(Number.isSafeInteger(f.bytes) && f.bytes>0 && /^[a-f0-9]{64}$/.test(f.sha256));
    paths.add(f.path);
  }
  assert.ok(paths.has('README.md') && paths.has(doc.portrait) && doc.portrait.startsWith('art/'));
  if (doc.idle) assert.ok(paths.has(doc.idle) && doc.idle.startsWith('art/'));
}
async function readJSON(name) {
  return JSON.parse(await readFile(new URL('../'+name+'.json',import.meta.url),'utf8'));
}
async function bounded(url,headers) {
  const res = await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(30000)});
  assert.equal(res.status,200,'HTTP ' + res.status);
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    assert.ok(size <= 2_000_000,'Response exceeds two megabytes');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export async function verify(row, token, request=bounded) {
  const bytes = await request(gateway(row.cid),{accept:'application/json'});
  checkManifest(row,bytes);
  if (token) {
    const url='https://api.pinata.cloud/v3/files/public?cid='+encodeURIComponent(row.cid);
    const result=JSON.parse((await request(url,{authorization:'Bearer '+token,accept:'application/json'})).toString('utf8'));
    assert.ok(result.data.files.some(f=>f.cid===row.cid),'No matching public Pinata record for '+row.id);
  }
}
async function main() {
  const mode = process.argv.slice(2).join(' ');
  assert.ok(['','--gateway','--pinata'].includes(mode), 'Expected no option, --gateway or --pinata');
  const index = await readJSON('character-packages');
  validate(index, await readJSON('roster'), await readJSON('roster_balance'));
  console.log(index.packages.length+' public packages, '+index.pending.length+' pending');
  for(const h of index.pending) console.log('Pending',h.id,h.reason);
  if (!mode) return;
  const token = mode === '--pinata' ? process.env.PINATA_JWT_ACCESS_TOKEN : undefined;
  if (mode === '--pinata') assert.ok(token,'Use a local read-only Pinata token. Never put it in a commit or pull request.');
  for (const row of index.packages) {
    try { await verify(row,token); }
    catch { throw new Error('Verification failed for '+row.id+' at '+gateway(row.cid)); }
    console.log(row.id,gateway(row.cid));
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
}
