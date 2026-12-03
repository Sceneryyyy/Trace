import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises'
import {createWriteStream} from 'node:fs'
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
