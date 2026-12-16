import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {checkManifest,gateway,validate,verify} from '../scripts/validate-character-packages.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../'+name+'.json',import.meta.url),'utf8'));
const index=read('character-packages'), roster=read('roster'), balance=read('roster_balance');
const madame=index.packages.find(p=>p.id==='ashveil');
test('every community and gameplay hero has a package or a historic hold',()=>{
  validate(index,roster,balance);
  assert.throws(()=>validate(index,roster,{heroes:[...balance.heroes,{id:'newcomer'}]}));
  assert.throws(()=>validate({...index,pending:[...index.pending,{id:'newcomer',reason:'skip'}]},roster,balance));
  const changed=structuredClone(roster);
  changed.heroes[0].cid=madame.cid;
  assert.throws(()=>validate(index,changed,balance));
});
test('no duplicate, partner model, generic credit, private URL, or missing digest',()=>{
  for (const patch of [{cid:'https://gateway.example'}, {id:index.packages[0].id}, {edition:'community'}, {credit:'AreBelong'}, {manifestSha256:''}, {download:'game'}]){
    const copy=structuredClone(index);
    Object.assign(copy.packages.find(p=>p.id==='ashveil'),patch);
    assert.throws(()=>validate(copy,roster,balance));
  }
  assert.throws(()=>validate({...index,packages:[...index.packages,madame]},roster,balance));
});
const manifest={schema:'arebelong-character-showcase/1',edition:'display-only',hero:{id:'ashveil'},credits:[{role:'Original character design',name:'@WDefook',url:'https://x.com/WDefook'}],
  portrait:'art/portrait.webp',rights:'For viewing only.',files:['README.md','art/portrait.webp'].map(path=>({path,bytes:100,sha256:'a'.repeat(64)}))};
function fixture(obj){
  const body=Buffer.from(JSON.stringify(obj));
  return [{...madame,manifestSha256:createHash('sha256').update(body).digest('hex')},body];
}
test('verify exact bytes, artist URL, identity and display-only file declarations',()=>{
  const [row,body]=fixture(manifest);
  checkManifest(row,body);
  assert.throws(()=>checkManifest(row,Buffer.concat([body,Buffer.from('\n')])));
  for(const patch of [{credits:[]},{hero:{id:'other'}},{rights:'open'},{portrait:'source.png'},{files:[...manifest.files,{...manifest.files[0],path:'model.glb'}]}]){
    assert.throws(()=>checkManifest(...fixture({...manifest,...patch})));
  }
});
test('the Pinata credential only reaches the fixed API origin, never the public gateway',async()=>{
  const [row,body]=fixture(manifest), calls=[];
  const request=async(url,headers)=>{
    calls.push({url,headers});
    return calls.length===1 ? body : Buffer.from(JSON.stringify({data:{files:[{cid:row.cid}]}}));
  };
  await verify(row,'offline-fixture',request);
  assert.equal(calls.length,2);
  assert.equal(calls[0].url,gateway(row.cid));
  assert.equal(calls[0].headers.authorization,undefined);
  assert.equal(calls[1].url,'https://api.pinata.cloud/v3/files/public?cid='+row.cid);
  assert.equal(calls[1].headers.authorization,'Bearer offline-fixture');
  await assert.rejects(verify(row,'test',async url=>url===gateway(row.cid)?body:Buffer.from('{"data":{"files":[]}}')));
});
