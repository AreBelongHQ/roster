import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { validateIndex, validateManifest } from '../scripts/validate-world-assets.mjs';

const root = 'bafybei' + 'a'.repeat(52);
const row = {id:'trail-lantern',cid:root};
const index = () => ({$schema:'./world-assets.schema.json',schemaVersion:1,wards:[{...row}],couriers:[]});
const file = () => ({bytes:100,sha256:'d'.repeat(64)});
const manifest = () => ({
  schema:'arebelong-world-asset',schemaVersion:1,id:row.id,kind:'ward',role:'vision',
  name:'Trail Lantern',description:'A scouting ward.',credit:'AreBelong',reuseTerms:'Use with credit.',
  files:{'model.glb':file(),'preview.png':file()}
});

test('published indexes and independent hero roster both load',async () => {
  const world=JSON.parse(await readFile(new URL('../world-assets.json',import.meta.url)));
  const heroes=JSON.parse(await readFile(new URL('../roster.json',import.meta.url)));
  assert.doesNotThrow(()=>validateIndex(world));
  assert.ok(heroes.heroes.length>=3);
});
test('rejects duplicate identities or roots across asset categories',() => {
  for (const courier of [{...row,id:'postrunner'},{...row,cid:root.slice(0,-1)+'e'}]) {
    const i=index();i.couriers.push(courier);
    assert.throws(()=>validateIndex(i),/repeats/);
  }
});
test('rejects unknown groups, paths, links and object keys',() => {
  for (const update of [i=>{i.heroes=[]},i=>{i.wards[0].cid='ipfs://'+root},i=>{i.wards[0].id='../gate'},i=>{i.wards[0].name='Lamp'}]) {
    const i=index();update(i);assert.throws(()=>validateIndex(i));
  }
});
test('validates package identity, authorship, role and file digests',() => {
  let m=manifest();validateManifest(m,'ward',row.id);
  for (const change of [m=>{m.credit=' '},m=>{m.role='delivery'},m=>{m.files['model.glb'].sha256='wrong'},m=>{m.files['preview.png'].bytes=0}]) {
    m=manifest();change(m);assert.throws(()=>validateManifest(m,'ward',row.id));
  }
  assert.throws(()=>validateManifest(manifest(),'courier',row.id));
  assert.throws(()=>validateManifest(manifest(),'ward','different'));
});
