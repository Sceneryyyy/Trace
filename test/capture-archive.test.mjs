import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises'
import {createWriteStream} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {pipeline} from 'node:stream/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build} from 'esbuild'

const require=createRequire(import.meta.url)
async function load(name){
 const code=await build({entryPoints:['src/trace/'+name+'.ts'],bundle:true,platform:'node',format:'cjs',write:false})
 const module={exports:{}}
 new Function('require','module','exports',code.outputFiles[0].text)(require,module,module.exports)
 return module.exports
}
const {writeCapture,extractCapture,readCaptureSlice}=await load('captureArchive')
const {captureMaxBytes,checkCaptureSize,captureBudget}=await load('captureCapacity')

async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'tracecapture-test-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 const spectrum={fftSize:512,hop:128,bins:257,firstFrame:'512',columns:2,channels:1,unit:'dBFS',window:'periodic-hann'}
 const scope={startFrame:'0',endFrame:'2048'}
 const manifest={product:'TraceCapture',version:1,appVersion:'test',createdAt:'2026-12-03T00:00:00Z',mode:'analysis',
  source:{label:'fixture',sampleRate:48000,channels:1,frames:'2048',integrity:{state:'unknown',notes:[]},pcmSha256:['a'.repeat(64)]},
  scope,view:{positionFrame:'512',window:scope,selection:null},spectrum,markers:[]}
 const bins=Buffer.alloc(2*(1+4*spectrum.bins))
 bins[0]=1;bins.writeFloatLE(-24.5,1+17*4);bins[1+4*spectrum.bins]=2
 const paths=new Map()
 for(const [name,data] of Object.entries({'summary.csv':'summary\n','history.csv':'history\n','events.csv':'events\n','waveform.csv':'waveform\n',
   'preview.json':JSON.stringify({waveform:[],loudness:[],events:[],summary:{integrated:null,lra:null,truePeak:null,events:0}}),'spectrogram/channel-0.bin':bins})){
  const path=join(dir,name.replace('/','-'))
  await writeFile(path,data)
  paths.set(name,path)
 }
 return {dir,manifest,paths,destination:join(dir,'fixture.tracecapture')}
}

test('portable analysis captures round-trip numeric points and explicit missing-data statuses',async t=>{
 const {dir,manifest,paths,destination}=await fixture(t)
 const saved=await writeCapture(destination,manifest,paths)
 const opened=await extractCapture(destination,dir)
 assert.deepEqual(opened.manifest,JSON.parse(JSON.stringify(saved)))
 const slice=await readCaptureSlice(opened.directory,opened.manifest,0,0)
 assert.equal(slice.values[17],-24.5)
 assert.deepEqual([...slice.statuses],[1,2])
 assert.equal(slice.columns,2)
 await assert.rejects(readCaptureSlice(opened.directory,opened.manifest,0,2),/CAPTURE_INVALID/)
})

test('a full audio archive keeps the entire source and both annotated tag types',async t=>{
 const {dir,manifest,paths,destination}=await fixture(t)
 const pcm=Buffer.alloc(44+2048*2)
 pcm.write('RIFF');pcm.writeUInt32LE(pcm.length-8,4);pcm.write('WAVEfmt ',8);pcm.writeUInt32LE(16,16)
 pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(48000,24);pcm.writeUInt32LE(96000,28)
 pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write('data',36);pcm.writeUInt32LE(2048*2,40)
 pcm.writeInt16LE(777,44);pcm.writeInt16LE(-777,pcm.length-2)
 const audio=join(dir,'fixture.wav'),name='audio/part-0000.wav'
 await writeFile(audio,pcm);paths.delete('spectrogram/channel-0.bin');paths.set(name,audio)
 const tags=[
  {id:randomUUID(),label:'门口脚步',comment:'第一声偏响',startFrame:'100',endFrame:null,createdAt:manifest.createdAt},
  {id:randomUUID(),label:'反复听尾音',comment:'注意过门处',startFrame:'512',endFrame:'800',createdAt:manifest.createdAt},
 ]
 await writeCapture(destination,{...manifest,mode:'audio',audio:{count:1},spectrum:undefined,markers:tags,
  source:{...manifest.source,pcmSha256:[createHash('sha256').update(pcm).digest('hex')]},
  view:{...manifest.view,selection:{startFrame:'512',endFrame:'800'}}},paths)
 const opened=await extractCapture(destination,dir)
 assert.deepEqual(opened.manifest.markers,tags)
 assert.deepEqual(opened.manifest.scope,{startFrame:'0',endFrame:'2048'})
 assert.deepEqual(await readFile(join(opened.directory,name)),pcm)
})

test('capture export preserves an existing destination and cancellation leaves no new package',async t=>{
 const {dir,manifest,paths,destination}=await fixture(t)
 await writeFile(destination,'existing')
 await assert.rejects(writeCapture(destination,manifest,paths),/EEXIST/)
 assert.equal(await readFile(destination,'utf8'),'existing')
 const cancelled=join(dir,'cancelled.tracecapture')
 await assert.rejects(writeCapture(cancelled,manifest,paths,AbortSignal.abort()),{name:'AbortError'})
 await assert.rejects(readFile(cancelled),/ENOENT/)
})

test('truncated archive is rejected and cannot expose a partially opened session',async t=>{
 const {dir,manifest,paths,destination}=await fixture(t)
 await writeCapture(destination,manifest,paths)
 const bytes=await readFile(destination)
 await writeFile(destination,bytes.subarray(0,bytes.length-20))
 await assert.rejects(extractCapture(destination,dir))
})

test('the capacity includes exactly 2 GiB and rejects the very next byte',()=>{
 assert.equal(captureMaxBytes,2147483648)
 assert.doesNotThrow(()=>checkCaptureSize(captureMaxBytes))
 assert.throws(()=>checkCaptureSize(captureMaxBytes+1),/CAPTURE_TOO_LARGE/)
 const reserve=captureBudget()
 reserve(captureMaxBytes-1)
 reserve(1)
 assert.throws(()=>reserve(1),/CAPTURE_TOO_LARGE/)
})

test('opening counts the manifest toward the expanded limit before creating a session',async t=>{
 const {dir,manifest,paths,destination}=await fixture(t)
 const generated=await writeCapture(destination,manifest,paths)
 const oversized=join(dir,'oversized.tracecapture')
 // Exercise the manifest budget without allocating multi-GiB test media.
 generated.files['history.csv'].bytes=captureMaxBytes
 const {ZipFile}=require('yazl')
 const zip=new ZipFile()
 zip.addBuffer(Buffer.from(JSON.stringify(generated)),'manifest.json')
 for(const [name,path] of paths)zip.addFile(path,name)
 zip.end()
 await pipeline(zip.outputStream,createWriteStream(oversized))
 const before=await readdir(dir)
 await assert.rejects(extractCapture(oversized,dir),/CAPTURE_TOO_LARGE/)
 assert.deepEqual(await readdir(dir),before)
})
