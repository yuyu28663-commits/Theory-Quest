// Package-local, read-only integrity checks. The native host is exercised separately.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {runtimeFiles} from './runtime_files.mjs'
import vm from 'node:vm'
const root=fileURLToPath(new URL('../',import.meta.url))
function read(f){
 assert.ok(/^(?!\/)(?!.*\.\.\/)[a-zA-Z0-9_\-./]+$/.test(f))
 const p=root+f
 assert(fs.lstatSync(p).isFile()&&fs.realpathSync(p).startsWith(fs.realpathSync(root)+'/'))
 return fs.readFileSync(p)
}
const digest=b=>createHash('sha256').update(b).digest('hex')
const info=JSON.parse(read('CANDIDATE.json'))
assert.equal(info.version,'M38')
const runtime=runtimeFiles(root)
assert.deepEqual(runtime,Object.keys(info.sha256))
for(const [path,sha] of Object.entries({...info.sha256,...info.documentationSha256})){
 const content=read(path)
 assert.equal(digest(content),sha,path)
 if(/\.(?:[mc]?js|maxpat|amxd|html|json|md)$/.test(path))assert.doesNotMatch(content.toString(),/\/Users\/[^.\s/'"]+\//,path+' has a development path')
}
const dev=read('TheoryQuest_Stage.amxd')
assert.equal(dev.subarray(0,4).toString(),'ampf')
assert.equal(dev.subarray(24,28).toString(),'ptch')
assert.equal(dev.readUInt32LE(28),dev.length-32)
const project=JSON.parse(dev.subarray(32).toString().replace(/\0+$/,'').trim())
assert.deepEqual(project,JSON.parse(read('TheoryQuest_Stage.maxpat')))
assert.ok(project.patcher.title.endsWith('M38'))
assert(project.patcher.lines.some(({patchline:p})=>p.source[0]==='midi-in'&&p.destination[0]==='midi-out'))
const ctx={window:{}}
for(const f of ['tempo07/tempo_assets','tempo07/tempo_motions','atelier/dye'])vm.runInNewContext(String(read('stage/'+f+'.js')),ctx)
const {TQTempoAssets:a,TQTempoMotions:m,TQVelvetMap:dye}=ctx.window
for(const t of [a.moc,...a.textures])assert.equal(digest(Buffer.from(t.data,'base64')),t.sha256)
assert.equal(digest(Buffer.from(dye.split(',')[1],'base64')),info.velvet)
assert.equal(a.moc.sha256,m.mocSha256)
assert.equal(m.baked,true);assert.equal(Object.keys(m.motions).length,23)
const art=digest(a.textures.map(x=>x.sha256).join('\n'))
assert.equal(art,a.artSetSha256);assert.equal(art,info.artSetSha256)
assert.equal(a.drawableIds.length,102);assert.equal(a.parameterIds.length,36)
for (const t of JSON.parse(read('stage/fonts/sources.json')).fonts)assert.equal(digest(read('stage/fonts/'+t.file)),t.sha256)
console.log(JSON.stringify({version:info.version,files:runtime.length,art,sha256:digest(dev),motions:23,drawables:102,portable:true}))
