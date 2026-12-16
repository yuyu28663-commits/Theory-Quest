import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { runtimeFiles } from '../tools/runtime_files.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(resolve(root, file), 'utf8');
const hash = data => createHash('sha256').update(data).digest('hex');

test('Both Max patches resolve dependencies relative to the extracted folder', () => {
  for (const file of ['TheoryQuest_Stage.maxpat', 'TQ_M36_Standalone.maxpat']) {
    const deps = JSON.parse(read(file)).patcher.dependency_cache;
    assert.ok(deps.some(dep => dep.name === 'tq_device.js'));
    for (const dep of deps) {
      assert.equal(dep.bootpath, '.');
      assert.equal(dep.patcherrelativepath, '.');
      assert.match(dep.name, /^[\w-]+\.js$/);
      assert.ok(read(dep.name).length > 0);
    }
  }
});

test('External resources, sprite layers and notices are present', () => {
  const files = runtimeFiles(root);
  assert.equal(files.filter(f => f.endsWith('.png') && f.includes('rig')).length, 32);
  assert.ok(files.includes('stage/tempo07/LICENSE-PurismCore.txt'));
  for (const file of files) {
    const path = resolve(root, file);
    assert.ok(path.startsWith(resolve(root) + sep), file);
    assert.ok(statSync(path).size > 0, file);
  }
  for (const { file, sha256 } of JSON.parse(read('stage/fonts/sources.json')).fonts) {
    assert.equal(hash(readFileSync(resolve(root, 'stage/fonts', file))), sha256, file);
  }
});

test('Tempo model and textures match their hashes and the 23 motion bundle', () => {
  const window = {};
  for (const file of ['tempo_assets', 'tempo_motions']) {
    vm.runInNewContext(read('stage/tempo07/' + file + '.js'), { window });
  }
  const { moc, textures } = window.TQTempoAssets;
  assert.equal(textures.length, 2);
  for (const item of [moc, ...textures]) {
    assert.equal(hash(Buffer.from(item.data, 'base64')), item.sha256, item.file);
  }
  assert.equal(window.TQTempoMotions.mocSha256, moc.sha256);
  assert.equal(Object.keys(window.TQTempoMotions.motions).length, 23);
});
