import {open, lstat, mkdtemp, rm, writeFile} from 'node:fs/promises'
import {createWriteStream} from 'node:fs'
import {join} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {AnalysisCache} from './analysisCache'
import {writeCapture} from './captureArchive'
import {captureAudioName, captureReportFiles, captureSpectrumName, type CaptureManifest, type CaptureMode, type CaptureRange, type CaptureSpectrum, type CaptureView} from './captureArchiveTypes'
import {captureBudget} from './captureCapacity'
import type {AnalysisSource} from './analysisService'
import {buildReport} from './reportBuilder'
import type {ReportRequest} from './reportTypes'
import type {SpectrogramNative} from './spectrogramService'
import {fileSpectrogramSource,spectralConfig} from './spectrogramSource'
import {validateSpectrogramTile} from './spectrogramTile'
import {product} from './product'

type ExportInput = {
 mode:CaptureMode; source:AnalysisSource; report:Omit<ReportRequest,'outputDirectory'>
 view:CaptureView; destination:string; workRoot:string
}

export async function prepareCaptureExport(mode:CaptureMode,source:AnalysisSource,scope:CaptureRange,fftSize:number,signal:AbortSignal){
 const reserve=captureBudget()
 if(mode==='audio'){
  for(const path of source.sources){
   signal.throwIfAborted()
   const file=await lstat(path)
   if(!file.isFile())throw Error('CAPTURE_INVALID')
   reserve(file.size)
  }
  return {reserve,spectrum:undefined}
 }
 const hop=Math.min(fftSize/4,Math.floor(source.sampleRate/50)),bins=fftSize/2+1
 const start=BigInt(scope.startFrame),end=BigInt(scope.endFrame)
 const step=BigInt(hop),initial=BigInt(fftSize)
 const first=start>initial?initial+(start-initial+step-1n)/step*step:initial
 const columns=end<first?0:Number((end-first)/step+1n)
 reserve(columns*(1+bins*4)*source.channelCount)
 const spectrum:CaptureSpectrum={fftSize,hop,bins,firstFrame:String(first),columns,channels:source.channelCount,window:'periodic-hann',unit:'dBFS'}
 return {reserve,spectrum}
}

async function writeSpectrum(input:ExportInput,spectrum:CaptureSpectrum,directory:string,native:SpectrogramNative,signal:AbortSignal,progress:(message:string)=>void){
 const {source,report}=input,{fftSize,hop,bins,columns}=spectrum
 const bound=fileSpectrogramSource(source,report.cacheKey)
 const first=BigInt(spectrum.firstFrame),step=BigInt(hop)
 const files=new Map<string,string>()
 for(let channel=0;channel<source.channelCount;channel++){
  const name=captureSpectrumName(channel),file=join(directory,'channel-'+channel+'.bin')
  const output=await open(file,'wx')
  try{
   for(let index=0;index<columns;index+=64){
    signal.throwIfAborted()
    const length=Math.min(64,columns-index),firstFrame=String(first+BigInt(index)*step)
    const tile=validateSpectrogramTile(await native.spectrogramTile({...bound.request,firstFrame,columns:length,
     positionFrame:String(BigInt(firstFrame)+BigInt(length-1)*step),config:spectralConfig({fftSize,channel:channel===0?'left':'right'})}))
    if(tile.firstFrame!==firstFrame || tile.columns!==length || tile.fftSize!==fftSize ||
       tile.sampleRate!==source.sampleRate || tile.channels!==source.channelCount) throw Error('CAPTURE_SPECTRUM_MISMATCH')
    const stride=1+bins*4,buffer=Buffer.alloc(length*stride)
    for(let col=0;col<length;col++){
     buffer[col*stride]=tile.status[col]
     for(let bin=0;bin<bins;bin++) buffer.writeFloatLE(tile.decibels[col*bins+bin],col*stride+1+bin*4)
    }
    await output.writeFile(buffer)
    progress('计算时频数据 · '+Math.floor((channel*columns+index+length)/(spectrum.channels*columns)*100)+'%')
   }
  }finally{await output.close()}
  files.set(name,file)
 }
 return files
}

export async function exportCapture(input:ExportInput,{reserve,spectrum}:Awaited<ReturnType<typeof prepareCaptureExport>>,native:SpectrogramNative,signal:AbortSignal,progress:(message:string)=>void){
 const directory=await mkdtemp(join(input.workRoot,'export-'))
 try{
  const {source,mode,report}=input
  const files=spectrum?await writeSpectrum(input,spectrum,directory,native,signal,progress):new Map<string,string>()
  const reportDir=join(directory,'report')
  progress('生成波形、响度和测量事件')
  const result=await buildReport({...report,outputDirectory:reportDir},undefined,()=>signal.aborted,reserve)
  const cache=await AnalysisCache.open(report.cacheDirectory,report.cacheKey)
  const wave=await cache.waveform('0',result.analysis.frames,1200)
  const loudness=await cache.loudness('0',result.analysis.frames,600)
  const offset=BigInt(report.source.scope.startFrame)
  const wavePath=join(directory,'waveform.csv')
  async function* waveCsv(){
   const header='start_frame,end_frame,channel,min_pcm,max_pcm,flags\r\n'
   reserve(Buffer.byteLength(header))
   yield header
   for await(const row of cache.waveformRows()){
    signal.throwIfAborted()
    for(let channel=0;channel<row.min.length;channel++){
     const rowText=[BigInt(row.startFrame)+offset,BigInt(row.frame)+offset,channel,row.min[channel],row.max[channel],row.flags].join(',')+'\r\n'
     reserve(Buffer.byteLength(rowText))
     yield rowText
    }
   }
  }
  await pipeline(waveCsv(),createWriteStream(wavePath,{flags:'wx'}),{signal})
  files.set('waveform.csv',wavePath)
  const preview={
   waveform:wave.map(({startFrame,frame,min,max,flags})=>({startFrame:String(BigInt(startFrame)+offset),endFrame:String(BigInt(frame)+offset),min,max,flags})),
   loudness:loudness.map(point=>({...point,frame:String(BigInt(point.frame)+offset)})),
   events:[...result.eventPreview].sort((a,b)=>Number(a.startFrame)-Number(b.startFrame)),
   summary:{integrated:result.summary.integratedToCursor.value,lra:result.summary.loudnessRange.value,truePeak:result.summary.maxTruePeak.value,events:result.events}
  }
  const previewFile=join(directory,'preview.json')
  const previewBody=Buffer.from(JSON.stringify(preview))
  reserve(previewBody.byteLength)
  await writeFile(previewFile,previewBody,{flag:'wx',signal})
  files.set('preview.json',previewFile)
  for(const name of captureReportFiles) files.set(name,join(reportDir,name))
  if(mode==='audio') source.sources.forEach((path,i)=>files.set(captureAudioName(i),path))
  const {startFrame,endFrame}=report.source.scope
  const manifest:Omit<CaptureManifest,'files'>={
   product:'TraceCapture',version:1,appVersion:product.version,createdAt:result.createdAt,mode,
   source:{label:source.label,sampleRate:source.sampleRate,channels:source.channelCount,frames:source.frames,
    format:source.assetFormat,origin:result.source.origin,integrity:result.source.integrity,pcmSha256:result.analysis.sourceSha256,mediaIdentity:result.analysis.mediaIdentity},
   scope:{startFrame,endFrame},view:input.view,markers:result.markers||[],
   audio:mode==='audio'?{count:source.sources.length,range:source.decodeRange}:undefined,spectrum
  }
  progress('校验并写入会话文件')
  return await writeCapture(input.destination,manifest,files,signal)
 }finally{await rm(directory,{recursive:true,force:true}).catch(()=>{})}
}
