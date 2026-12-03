import {createHash, randomUUID} from 'node:crypto'
import {createReadStream, createWriteStream} from 'node:fs'
import {link, lstat, mkdir, mkdtemp, open, rm, unlink} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {Transform, type Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {open as openZip, type Entry, type ZipFile as ReadZip} from 'yauzl'
import {ZipFile} from 'yazl'
import {captureAudioName, capturePageColumns, captureTableFiles, captureSpectrumName, type CaptureManifest, type CapturePreview, type CaptureRange, type CaptureSlice} from './captureArchiveTypes'
import {validateMarker} from './markerStore'
import {captureBudget,checkCaptureSize} from './captureCapacity'

const metadataLimit = 2 * 1024 * 1024
const maxAudioParts = 2048
const maxFrame = BigInt(Number.MAX_SAFE_INTEGER)
const digest = /^[a-f0-9]{64}$/
const invalid = () => Error('CAPTURE_INVALID')
const isFrame = (value:unknown): value is string =>
 typeof value==='string' && /^(0|[1-9][0-9]{0,15})$/.test(value) && BigInt(value)<=maxFrame

function validateRange(value:CaptureRange, frames:bigint) {
 if(!value || !isFrame(value.startFrame) || !isFrame(value.endFrame) ||
   BigInt(value.endFrame)<=BigInt(value.startFrame) || BigInt(value.endFrame)>frames) throw invalid()
}

function validateManifest(m:CaptureManifest,manifestBytes:number) {
 if(!m || m.product!=='TraceCapture' || m.version!==1 || !['audio','analysis'].includes(m.mode) ||
   typeof m.appVersion!=='string' || m.appVersion.length>80 || !Number.isFinite(Date.parse(m.createdAt)) ||
   !m.source || typeof m.source.label!=='string' || !m.source.label || m.source.label.length>1024 ||
   !Number.isInteger(m.source.sampleRate) || m.source.sampleRate<8000 || m.source.sampleRate>96000 ||
   ![1,2].includes(m.source.channels) || !isFrame(m.source.frames) ||
   (m.source.origin!==undefined && !['imported','recording'].includes(m.source.origin)) ||
   !m.source.integrity || !['complete','estimated','gaps','unknown'].includes(m.source.integrity.state) ||
   !Array.isArray(m.source.integrity.notes) || m.source.integrity.notes.length>1000 ||
   m.source.integrity.notes.some(n=>typeof n!=='string' || n.length>2048) ||
   !Array.isArray(m.source.pcmSha256) || !m.source.pcmSha256.length || m.source.pcmSha256.length>maxAudioParts ||
   m.source.pcmSha256.some(value=>typeof value!=='string' || !digest.test(value)) ||
   (m.source.mediaIdentity!==undefined && (typeof m.source.mediaIdentity!=='string' || m.source.mediaIdentity.length>65536))) throw invalid()
 const format=m.source.format
 if(format && (!['mp3','wav','aac'].includes(format.format) ||
   format.sampleRate!==m.source.sampleRate || format.channelCount!==m.source.channels ||
   (format.encoding!==undefined && !['pcm16','pcm24','float32'].includes(format.encoding)) ||
   (format.container!==undefined && !['mp3','adts','m4a','wav'].includes(format.container)) ||
   (format.bitrate!==undefined && (!Number.isFinite(format.bitrate) || format.bitrate<=0)))) throw invalid()
 const frames=BigInt(m.source.frames)
 validateRange(m.scope,frames)
 if(!m.view || !isFrame(m.view.positionFrame) || BigInt(m.view.positionFrame)>frames) throw invalid()
 validateRange(m.view.window,frames)
 if(m.view.selection) validateRange(m.view.selection,frames)
 if(!Array.isArray(m.markers) || m.markers.length>512) throw invalid()
 m.markers=m.markers.map(marker=>validateMarker(marker,m.source.frames))
 const names:string[]=[...captureTableFiles,'preview.json']
 if(m.mode==='audio'){
  if(!m.audio || m.spectrum || !Number.isInteger(m.audio.count) || m.audio.count<1 ||
    m.audio.count!==m.source.pcmSha256.length || m.scope.startFrame!=='0' || m.scope.endFrame!==m.source.frames) throw invalid()
  if(m.audio.range){
   validateRange(m.audio.range,maxFrame)
   if(BigInt(m.audio.range.endFrame)-BigInt(m.audio.range.startFrame)!==frames) throw invalid()
  }
  names.push(...Array.from({length:m.audio.count},(_,i)=>captureAudioName(i)))
 }else{
  if(m.audio) throw invalid()
  const s=m.spectrum
  if(!s || ![512,1024,2048,4096,8192,16384].includes(s.fftSize) || s.bins!==s.fftSize/2+1 ||
    s.hop!==Math.min(s.fftSize/4,Math.floor(m.source.sampleRate/50)) || s.window!=='periodic-hann' ||
    s.unit!=='dBFS' || s.channels!==m.source.channels || !Number.isSafeInteger(s.columns) || s.columns<0 ||
    !isFrame(s.firstFrame) || BigInt(s.firstFrame)<BigInt(s.fftSize) ||
    (BigInt(s.firstFrame)-BigInt(s.fftSize))%BigInt(s.hop)!==0n ||
    BigInt(s.firstFrame)<BigInt(m.scope.startFrame) || (s.columns>0 &&
     BigInt(s.firstFrame)+BigInt(s.columns-1)*BigInt(s.hop)>BigInt(m.scope.endFrame))) throw invalid()
  names.push(...Array.from({length:s.channels},(_,i)=>captureSpectrumName(i)))
 }
 if(!m.files || Object.keys(m.files).length!==names.length) throw invalid()
 const reserve=captureBudget()
 reserve(manifestBytes)
 for(const name of names){
  const member=m.files[name]
  if(!member || !Number.isSafeInteger(member.bytes) || member.bytes<0 ||
    typeof member.sha256!=='string' || !digest.test(member.sha256)) throw invalid()
  reserve(member.bytes)
 }
 if(m.files['preview.json'].bytes>metadataLimit) throw invalid()
 for(let i=0;i<(m.audio?.count||0);i++) if(m.files[captureAudioName(i)].sha256!==m.source.pcmSha256[i]) throw invalid()
 for(let i=0;m.spectrum && i<m.spectrum.channels;i++){
  if(m.files[captureSpectrumName(i)].bytes!==m.spectrum.columns*(1+4*m.spectrum.bins)) throw invalid()
 }
 return m
}

function hashStream(expected?:string) {
 const hash=createHash('sha256')
 return new Transform({
  transform(chunk:Buffer,_encoding,callback){hash.update(chunk);callback(null,chunk)},
  flush(callback){callback(expected && hash.digest('hex')!==expected?Error('CAPTURE_HASH_MISMATCH'):undefined)}
 })
}

export async function writeCapture(destination:string, draft:Omit<CaptureManifest,'files'>, sources:Map<string,string>, signal?:AbortSignal){
 const files:CaptureManifest['files']={}
 const reserve=captureBudget()
 for(const [name,path] of sources){
  signal?.throwIfAborted()
  const info=await lstat(path)
  if(!info.isFile()) throw invalid()
  reserve(info.size)
  files[name]={bytes:info.size,sha256:''}
 }
 for(const [name,path] of sources){
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(path,{signal})) hash.update(chunk)
  files[name].sha256=hash.digest('hex')
 }
 const manifest=validateManifest({...draft,files},0)
 const payload=Buffer.from(JSON.stringify(manifest,null,2)+'\n')
 if(payload.length>metadataLimit) throw Error('CAPTURE_TOO_LARGE')
 reserve(payload.length)
 const temporary=join(dirname(destination),'.tracecapture-'+randomUUID()+'.tmp')
 const zip=new ZipFile()
 const zipOutput=zip.outputStream as Readable
 zip.on('error',error=>zipOutput.destroy(error))
 const handle=await open(temporary,'wx')
 try{
  const reserveZip=captureBudget()
  const limit=new Transform({
   transform(chunk:Buffer,_encoding,callback){
    try{reserveZip(chunk.byteLength)}catch(error){callback(error as Error);return}
    callback(null,chunk)
   }
  })
  const result=pipeline(zipOutput,limit,handle.createWriteStream(),{signal})
  zip.addBuffer(payload,'manifest.json')
  for(const [name,path] of sources){
   zip.addReadStreamLazy(name,{size:files[name].bytes,compress:!name.startsWith('audio/')},callback=>{
    const checked=hashStream(files[name].sha256)
    callback(null,checked)
    void pipeline(createReadStream(path,{signal}),checked,{signal}).catch(error=>zipOutput.destroy(error))
   })
  }
  zip.end()
  await result
  signal?.throwIfAborted()
  await link(temporary,destination)
 }finally{
  await handle.close().catch(()=>{})
  await unlink(temporary).catch(()=>{})
 }
 return manifest
}

function openArchive(path:string):Promise<ReadZip>{
 return new Promise((resolve,reject)=>openZip(path,{lazyEntries:true,autoClose:false,strictFileNames:true,validateEntrySizes:true},(error,zip)=>error?reject(error):resolve(zip)))
}

function nextEntry(zip:ReadZip):Promise<Entry|undefined>{
 return new Promise((resolve,reject)=>{
  const cleanup=()=>{zip.off('entry',entry);zip.off('end',end);zip.off('error',error)}
  const entry=(value:Entry)=>{cleanup();resolve(value)}
  const end=()=>{cleanup();resolve(undefined)}
  const error=(cause:Error)=>{cleanup();reject(cause)}
  zip.once('entry',entry).once('end',end).once('error',error)
  zip.readEntry()
 })
}

function openMember(zip:ReadZip,entry:Entry):Promise<NodeJS.ReadableStream>{
 return new Promise((resolve,reject)=>zip.openReadStream(entry,(error,stream)=>error?reject(error):resolve(stream)))
}

export async function extractCapture(path:string, workRoot:string, signal?:AbortSignal){
 signal?.throwIfAborted()
 const fileInfo=await lstat(path)
 if(!fileInfo.isFile()) throw invalid()
 checkCaptureSize(fileInfo.size)
 const zip=await openArchive(path)
 zip.on('error',()=>{}) // nextEntry and member streams surface asynchronous failures.
 let directory:string|undefined
 try{
  checkCaptureSize(zip.fileSize)
  if(zip.entryCount<6 || zip.entryCount>maxAudioParts+6) throw invalid()
  const first=await nextEntry(zip)
  if(first?.fileName!=='manifest.json' || first.uncompressedSize>metadataLimit) throw invalid()
  const body:Buffer[]=[]
  for await(const chunk of await openMember(zip,first)){signal?.throwIfAborted();body.push(Buffer.from(chunk))}
  const manifestBuffer=Buffer.concat(body)
  const manifest=validateManifest(JSON.parse(manifestBuffer.toString('utf8')) as CaptureManifest,manifestBuffer.length)
  if(zip.entryCount!==Object.keys(manifest.files).length+1) throw invalid()
  directory=await mkdtemp(join(workRoot,'opened-'))
  const seen=new Set<string>()
  for(let entry=await nextEntry(zip);entry;entry=await nextEntry(zip)){
   signal?.throwIfAborted()
   const name=entry.fileName, expected=Object.hasOwn(manifest.files,name)?manifest.files[name]:undefined
   if(!expected || seen.has(name) || entry.uncompressedSize!==expected.bytes) throw invalid()
   seen.add(name)
   const target=join(directory,name)
   await mkdir(dirname(target),{recursive:true})
   const checked=hashStream(expected.sha256)
   await pipeline(await openMember(zip,entry),checked,createWriteStream(target,{flags:'wx'}),{signal})
  }
  if(seen.size!==Object.keys(manifest.files).length) throw invalid()
  const previewPath=join(directory,'preview.json')
  const file=await open(previewPath,'r')
  let preview:Omit<CapturePreview,'manifest'>
  try {preview=JSON.parse(await file.readFile('utf8')) as typeof preview} finally {await file.close()}
  if(!preview || !Array.isArray(preview.waveform) || preview.waveform.length>1600 ||
     !Array.isArray(preview.loudness) || preview.loudness.length>600 ||
     !Array.isArray(preview.events) || preview.events.length>1000 || !preview.summary ||
     !Number.isSafeInteger(preview.summary.events) || preview.summary.events<0 ||
     [preview.summary.integrated,preview.summary.lra,preview.summary.truePeak].some(value=>value!==null&&!Number.isFinite(value))) throw invalid()
  for(const point of preview.waveform){
   validateRange(point,BigInt(manifest.source.frames))
   if(!Array.isArray(point.min) || !Array.isArray(point.max) || point.min.length!==manifest.source.channels ||
     point.max.length!==manifest.source.channels || ![...point.min,...point.max].every(Number.isFinite) ||
     !Number.isInteger(point.flags)) throw invalid()
  }
  for(const point of preview.loudness){
   if(!point || !isFrame(point.frame) || BigInt(point.frame)>BigInt(manifest.source.frames) || !Number.isInteger(point.flags) ||
    [point.m,point.s,point.i].some(metric=>!metric || metric.unit!=='LUFS' ||
     !['ready','silence','gap','error','insufficient'].includes(metric.status) ||
     (metric.value!==null && !Number.isFinite(metric.value)))) throw invalid()
  }
  for(const event of preview.events){
   validateRange(event,BigInt(manifest.source.frames))
   if(!['true-peak','integrated-high','integrated-low','momentary-high','short-term-high','data-gap','data-error','loudness-gap','loudness-error'].includes(event.kind) ||
     !['ready','silence','gap','error'].includes(event.status) ||
     (event.channel!==null && (!Number.isInteger(event.channel) || event.channel<0 || event.channel>=manifest.source.channels)) ||
     [event.extreme,event.threshold].some(value=>value!==null&&!Number.isFinite(value))) throw invalid()
  }
  return {directory,manifest,preview:{manifest,waveform:preview.waveform,loudness:preview.loudness,events:preview.events,summary:preview.summary}}
 }catch(error){
  if(directory) await rm(directory,{recursive:true,force:true}).catch(()=>{})
  throw error
 }finally{zip.close()}
}

export async function readCaptureSlice(directory:string,manifest:CaptureManifest,channel:number,first:number):Promise<CaptureSlice>{
 const s=manifest.spectrum
 if(!s || !Number.isSafeInteger(channel) || channel<0 || channel>=s.channels ||
   !Number.isSafeInteger(first) || first<0 || first>=s.columns) throw invalid()
 const columns=Math.min(capturePageColumns,s.columns-first),stride=1+4*s.bins
 const values=new Float32Array(columns*s.bins), statuses=new Uint8Array(columns)
 const data=Buffer.alloc(columns*stride),path=join(directory,captureSpectrumName(channel))
 const file=await open(path,'r')
 try{
  let offset=0
  while(offset<data.length){
   const {bytesRead}=await file.read(data,offset,data.length-offset,first*stride+offset)
   if(!bytesRead) throw invalid()
   offset+=bytesRead
  }
 }finally{await file.close()}
 for(let col=0;col<columns;col++){
  statuses[col]=data[col*stride]
  if(statuses[col]>3) throw invalid()
  for(let bin=0;bin<s.bins;bin++){
   const value=data.readFloatLE(col*stride+1+bin*4)
   if(!Number.isFinite(value) && value!==-Infinity) throw invalid()
   values[col*s.bins+bin]=value
  }
 }
 return {first,columns,values,statuses}
}
