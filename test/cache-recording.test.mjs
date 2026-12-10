import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {build} from 'esbuild'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url),root=path.resolve('.')
await fs.mkdir('artifacts/iteration',{recursive:true})
const buildRoot=await fs.mkdtemp(path.join(root,'artifacts/iteration/cache-service-'))
for(const [entry,out]of [['src/trace/recording.ts','recording.cjs'],['src/trace/file-worker.ts','file-worker.js'],['src/trace/media-runner.ts','media-runner.js'],['src/trace/contracts.ts','contracts.cjs']])await build({entryPoints:[entry],outfile:path.join(buildRoot,out),bundle:true,platform:'node',format:'cjs'})
const {RecordingService}=require(path.join(buildRoot,'recording.cjs')),{validateRequest}=require(path.join(buildRoot,'contracts.cjs'))
const identity={sourceId:'test-source',epochId:'1',measurementEpoch:'1',originFrame:'24000',captureStartFrame:'24000',frames:'96000',sampleRate:48000,channelCount:2}
async function wave(options,frames){
 const bytes=Buffer.alloc(58+frames*8);bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(18,16);bytes.writeUInt16LE(3,20);bytes.writeUInt16LE(2,22);bytes.writeUInt32LE(48000,24);bytes.writeUInt32LE(384000,28);bytes.writeUInt16LE(8,32);bytes.writeUInt16LE(32,34);bytes.write('fact',38);bytes.writeUInt32LE(4,42);bytes.writeUInt32LE(frames,46);bytes.write('data',50);bytes.writeUInt32LE(frames*8,54)
 const file=options.basePath+'-1.wav';await fs.writeFile(file,bytes);await fs.writeFile(options.journalPath,JSON.stringify({event:'begin',captureStartFrame:'0'})+'\n'+JSON.stringify({event:'close',frames:String(frames)})+'\n')
 return {sampleRate:48000,channelCount:2,encoding:'float32',frames:String(frames),clippedSamples:'0',segments:[{file:path.basename(file),frames:String(frames),bytes:String(frames*8),clippedSamples:'0'}]}
}
async function setup(native){
 const dir=await fs.mkdtemp(path.join(buildRoot,'takes-')),service=new RecordingService({recordStart(){throw Error('REC must not start')},recordStop(){throw Error('REC must not stop')},recordStatus:()=>({phase:'idle'}),...native},'unused','unused',path.join(root,'build/trace-engine/Release/trace_engine.node'),()=>{})
 await service.setDirectory(dir);service.configure({encoding:'float32',sampleRate:'source',namePrefix:'CacheTest'});return {service,dir}
}
const mark=(id,startFrame,endFrame=null)=>({id:`00000000-0000-4000-8000-${String(id).padStart(12,'0')}`,startFrame,endFrame,label:`Marker ${id}`,comment:'复核备注',createdAt:'2026-12-08T00:00:00.000Z'})
test('saving a cache selection persists independent markers clipped to its audio',async()=>{
 const native={replaySave:options=>wave(options,Number(options.endFrame)-Number(options.startFrame))}
 const {service,dir}=await setup(native)
 const incoming=[mark(1,'0'),mark(2,'24000'),mark(3,'72000'),mark(4,'12000','36000'),mark(5,'60000','90000'),mark(6,'0','24000')]
 const range={startFrame:'24000',endFrame:'72000'}
 const saved=await service.saveReplay(identity,range,incoming)
 const copy=await service.saveReplay(identity,range,incoming)
 const reopened=(await setup(native)).service
 await reopened.setDirectory(dir)
 const bindingFor=async result=>{
  const source=await reopened.analysisSource(result.takeId,result.role)
  const hashes=reopened.session(result.takeId).document.assets.filter(asset=>asset.role===result.role).map(asset=>asset.hash)
  assert.equal(reopened.cacheMarkerBinding(source,['0'.repeat(64)]),undefined)
  return reopened.cacheMarkerBinding(source,hashes)
 }
 const markers=[mark(2,'0'),mark(4,'0','12000'),mark(5,'36000','48000')]
 const binding=await bindingFor(saved)
 assert.deepEqual(await binding.list(),markers)
 const edited={...markers[0],comment:'修改后的备注'}
 await Promise.all([binding.save(edited),binding.save(undefined,markers[1].id)])
 await reopened.setDirectory(dir)
 assert.deepEqual(await (await bindingFor(saved)).list(),[edited,markers[2]])
 assert.deepEqual(await (await bindingFor(copy)).list(),markers)
})
test('cache materialization creates its own origin and completes before graceful shutdown',async()=>{
 let release;const t=await setup({replaySave:options=>new Promise(resolve=>{release=async()=>resolve(await wave(options,48000))})})
 const saving=t.service.saveReplay(identity,{startFrame:'24000',endFrame:'72000'});assert.equal(t.service.busy(),true);assert.equal(t.service.activeSummary(),null)
 while(!release)await new Promise(r=>setTimeout(r,5))
 let finished=false;const closing=t.service.finish({phase:'idle'}).then(()=>finished=true);await new Promise(r=>setTimeout(r,20));assert.equal(finished,false)
 await release();const saved=await saving;await closing;const take=t.service.session(saved.takeId)
 assert.equal(take.document.frames,'48000');assert.equal(take.document.origin.startFrame,'24000');assert.equal(take.document.regions[0].startFrame,'0');assert.equal(take.document.status,'ready')
 assert.equal(take.document.assets[0].encoding,'float32');assert(take.document.assets[0].hash)
})
test('partial cache saving is retained and can use the existing recovery pipeline',async()=>{
 const t=await setup({replaySave:async options=>{await wave(options,480);throw Error('WAV_WRITE_FAILED')}})
 await assert.rejects(t.service.saveReplay(identity,{startFrame:'0',endFrame:'48000'},[mark(1,'120'),mark(2,'480'),mark(3,'240','600')]),/WAV_WRITE_FAILED/)
 const saved=t.service.summaries()[0];assert.equal(saved.status,'recoverable');assert.equal(saved.frames,'480')
 await t.service.recover(saved.id);const recovered=t.service.summaries()[0];assert.equal(recovered.status,'recovered');assert.equal(recovered.frames,'480');assert(recovered.roles.includes('recovered'))
 const source=await t.service.analysisSource(saved.id,'recovered')
 const hashes=t.service.session(saved.id).document.assets.filter(asset=>asset.role==='recovered').map(asset=>asset.hash)
 assert.deepEqual(await t.service.cacheMarkerBinding(source,hashes).list(),[mark(1,'120'),mark(3,'240','480')])
})
test('invalid memory ranges and identities do not create a take',async()=>{
 const t=await setup({replaySave:()=>{throw Error('must not be called')}})
 for(const [info,range]of [[identity,{startFrame:'0',endFrame:'96001'}],[{...identity,frames:'28800001'},{startFrame:'0',endFrame:'1'}],[{...identity,sourceId:''},{startFrame:'0',endFrame:'1'}]]){
  assert.throws(()=>t.service.saveReplay(info,range));assert.equal(t.service.summaries().length,0)
 }
})
test('saving a selection from the end of a maximum-length freeze preserves the selected frame range',async()=>{
 const startFrame='28752000',endFrame='28800000'
 const t=await setup({replaySave:async options=>{
  assert.deepEqual([options.startFrame,options.endFrame],[startFrame,endFrame])
  return wave(options,48000)
 }})
 const result=await t.service.saveReplay({...identity,frames:endFrame},{startFrame,endFrame})
 const saved=t.service.session(result.takeId).document
 assert.equal(saved.frames,'48000')
 assert.deepEqual([saved.origin.startFrame,saved.origin.endFrame],[startFrame,endFrame])
})
test('cache IPC accepts a live device or a frozen playback and selection intent, never paths',()=>{
 const req={protocolVersion:1,requestId:'test',expectedStateRevision:0,command:'cache.save',payload:{playbackId:'owned',useSelection:true}}
 assert.equal(validateRequest(req).command,'cache.save')
 assert.deepEqual(validateRequest({...req,payload:{deviceId:'endpoint'}}).payload,{deviceId:'endpoint'})
 assert.throws(()=>validateRequest({...req,payload:{...req.payload,deviceId:'endpoint'}}))
 assert.throws(()=>validateRequest({...req,payload:{deviceId:'endpoint',useSelection:false}}))
 assert.throws(()=>validateRequest({...req,payload:{...req.payload,path:'C:\\elsewhere\\audio.wav'}}))
 assert.throws(()=>validateRequest({...req,payload:{playbackId:'owned',useSelection:'yes'}}))
})
