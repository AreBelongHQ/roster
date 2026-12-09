import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const slug = /^[a-z][a-z0-9_-]{0,63}$/;
const cid = /^bafybei[a-z2-7]{51}[aeimquy4]$/;
const files = ['model.glb', 'preview.png'];
const roles = { ward: ['vision', 'detection'], courier: ['delivery'] };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keys = (value, fields) => object(value) && Object.keys(value).length === fields.length &&
  fields.every(key => Object.hasOwn(value, key));
const stringMatch = (pattern, value) => typeof value === 'string' && pattern.test(value);

export function validateIndex(data) {
  if (!keys(data, ['$schema','schemaVersion','wards','couriers']) ||
      data.$schema !== './world-assets.schema.json' || data.schemaVersion !== 1)
    throw new Error('Expected a version 1 world-assets index with wards and couriers.');
  const ids = new Set(), roots = new Set();
  for (const group of ['wards', 'couriers']) {
    if (!Array.isArray(data[group])) throw new Error(`Expected an array for ${group}`);
    for (const [n, entry] of data[group].entries()) {
      const at = `${group}[${n}]`;
      if (!keys(entry, ['id','cid']) || !stringMatch(slug, entry.id) || !stringMatch(cid, entry.cid))
        throw new Error(`${at} needs a stable id and a bare CIDv1 directory CID.`);
      if (ids.has(entry.id) || roots.has(entry.cid)) throw new Error(`${at} repeats an ID or CID in the world asset index.`);
      ids.add(entry.id);
      roots.add(entry.cid);
    }
  }
}

export function validateManifest(m, kind, id) {
  if (!keys(m,['schema','schemaVersion','id','kind','role','name','description','credit','reuseTerms','files']) ||
      m.schema !== 'arebelong-world-asset' || m.schemaVersion !== 1 ||
      !stringMatch(slug, m.id) || m.id !== id || m.kind !== kind || !Object.hasOwn(roles,kind) ||
      !roles[kind].includes(m.role)) throw new Error(`Expected a version 1 ${kind} package for ${id}.`);
  for (const field of ['name','description','credit','reuseTerms'])
    if (typeof m[field] !== 'string' || !m[field].trim()) throw new Error(`Missing package ${field}.`);
  if (!keys(m.files,files)) throw new Error('Expected file records for model.glb and preview.png.');
  for (const file of files) {
    const f=m.files[file];
    if (!keys(f,['bytes','sha256']) || !Number.isSafeInteger(f.bytes) || f.bytes < 1 ||
        !stringMatch(/^[a-f0-9]{64}$/,f.sha256)) throw new Error(`Invalid size or SHA-256 for ${file}.`);
  }
}

function checkModel(bytes) {
  if (bytes.length < 32 || bytes.toString('ascii',0,4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 ||
      bytes.readUInt32LE(8) !== bytes.length || bytes.readUInt32LE(16) !== 0x4e4f534a)
    throw new Error('Expected a binary glTF 2.0 model.');
  const end = 20 + bytes.readUInt32LE(12);
  if (end + 8 > bytes.length || bytes.readUInt32LE(end+4) !== 0x004e4942 ||
      end + 8 + bytes.readUInt32LE(end) !== bytes.length) throw new Error('Invalid or missing GLB binary data.');
  const scene=JSON.parse(bytes.toString('utf8',20,end));
  if (scene.asset?.version !== '2.0' || !scene.meshes?.some(mesh => mesh.primitives?.length) ||
      !scene.scenes?.some(s => s.nodes?.length) || !Array.isArray(scene.buffers) || scene.buffers.length !== 1 ||
      !Number.isSafeInteger(scene.buffers[0].byteLength) || scene.buffers[0].byteLength <= 0 ||
      scene.buffers[0].byteLength > bytes.readUInt32LE(end) || scene.buffers[0].uri !== undefined ||
      (scene.images ?? []).some(image => image.uri !== undefined || !Number.isInteger(image.bufferView)))
    throw new Error('Include a renderable scene and embed the geometry and textures inside the GLB.');
}

export async function validatePackage(directory,kind,id) {
  const manifest=JSON.parse(await readFile(join(directory,'manifest.json'),'utf8'));
  validateManifest(manifest,kind,id);
  for (const file of files) {
    const bytes=await readFile(join(directory,file));
    if (bytes.length !== manifest.files[file].bytes || createHash('sha256').update(bytes).digest('hex') !== manifest.files[file].sha256)
      throw new Error(`Contents differ from the manifest for ${file}.`);
    if (file === 'model.glb') checkModel(bytes);
    else if (bytes.length < 33 || bytes.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' ||
      bytes.toString('ascii',12,16) !== 'IHDR' || !bytes.readUInt32BE(16) || !bytes.readUInt32BE(20))
      throw new Error('Expected a PNG preview with nonzero dimensions.');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args=process.argv.slice(2);
    if (args.length===0) validateIndex(JSON.parse(await readFile(new URL('../world-assets.json',import.meta.url),'utf8')));
    else if (args.length===4 && args[0]==='--package') await validatePackage(args[1],args[2],args[3]);
    else throw new Error('Usage: node scripts/validate-world-assets.mjs [--package DIRECTORY ward|courier ID]');
    console.log('World asset validation passed.');
  } catch (e) { console.error(e.message); process.exitCode=1; }
}
