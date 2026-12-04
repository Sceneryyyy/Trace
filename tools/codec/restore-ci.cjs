// Recover the exact pinned runtime from a verified candidate on runner drift.
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto'),{pipeline}=require('node:stream/promises')
const yauzl=require('yauzl')
const {runtimeVerifier}=require('./install.cjs')
const root=path.resolve(__dirname,'../..')
const artifact={bytes:173915167,sha256:'c7e67a9bb7735efca61ac121fab7daf142d9a8e17a23863fca60a899ca8b42fd',inner:'Trace-0.1.0-preview.31-Windows-x64.zip'}
async function requireArtifact(file){
 const info=await fs.promises.lstat(file)
 if(!info.isFile()||info.size!==artifact.bytes)throw Error('CODEC_CI_ARTIFACT_SIZE')
 const hash=createHash('sha256')
 for await(const chunk of fs.createReadStream(file))hash.update(chunk)
 if(hash.digest('hex')!==artifact.sha256)throw Error('CODEC_CI_ARTIFACT_HASH')
}
const open=file=>new Promise((resolve,reject)=>yauzl.open(file,{lazyEntries:true,autoClose:false,strictFileNames:true},(e,z)=>e?reject(e):resolve(z)))
const entry=zip=>new Promise((resolve,reject)=>{
 const done=(error,value)=>{
  zip.off('entry',onEntry);zip.off('error',onError);zip.off('end',onEnd)
  if(error)reject(error);else resolve(value)
 }
 const onEntry=value=>done(null,value),onError=error=>done(error),onEnd=()=>done(null,null)
 zip.once('entry',onEntry);zip.once('error',onError);zip.once('end',onEnd);zip.readEntry()
})
const input=(z,e)=>new Promise((resolve,reject)=>z.openReadStream(e,(error,stream)=>error?reject(error):resolve(stream)))
async function extract(file,folder,requested){
 const zip=await open(file),seen=new Set()
 try{
  for(let member; (member=await entry(zip)); ){
   if(!Object.hasOwn(requested,member.fileName))continue
   const name=member.fileName,mode=(member.externalFileAttributes>>>16)&0xf000
   if(seen.has(name)||mode===0xa000)throw Error('CODEC_CI_ARCHIVE_MEMBER: '+name)
   seen.add(name)
   // Use only fixed destinations, never paths from the archive.
   await pipeline(await input(zip,member),fs.createWriteStream(path.join(folder,requested[name]),{flags:'wx'}))
  }
 }finally{zip.close()}
 if(seen.size!==Object.keys(requested).length)throw Error('CODEC_CI_ARCHIVE_INCOMPLETE')
}
async function restore(file,destination){
 await requireArtifact(file)
 await fs.promises.mkdir(path.dirname(destination),{recursive:true})
 const temp=await fs.promises.mkdtemp(path.join(path.dirname(destination),'.codec-ci-'))
 const next=path.join(temp,'codec')
 try{
  await fs.promises.mkdir(path.join(next,'bin'),{recursive:true})
  await extract(file,temp,{
   'ffmpeg-build-report.json':'codec/build-report.json','ffmpeg-config.h':'codec/config.h',
   'ffmpeg-config.mak':'codec/config.mak','ffmpeg-system-inputs.json':'codec/system-inputs.json',
   [artifact.inner]:'application.zip',
  })
  await extract(path.join(temp,'application.zip'),next,{
   'resources/ffmpeg/ffmpeg.exe':'bin/ffmpeg.exe','resources/ffmpeg/ffprobe.exe':'bin/ffprobe.exe',
  })
  for(const [from,to] of [['COPYING.GPLv3','LICENSE'],['README-build.txt','README.txt']]){
   await fs.promises.copyFile(path.join(root,'references/trace-ffmpeg',from),path.join(next,to))
  }
  runtimeVerifier()(next)
  if(fs.existsSync(destination))throw Error('CODEC_CI_DESTINATION_EXISTS')
  await fs.promises.rename(next,destination)
  console.log('TRACE_CODEC_CI_RUNTIME_RESTORED')
 }finally{await fs.promises.rm(temp,{recursive:true,force:true})}
}
if(require.main===module){
 if(process.argv.length!==3){console.error('Usage: restore-ci.cjs <verified historical Actions artifact.zip>');process.exitCode=1}
 else restore(process.argv[2],path.join(root,'.tools/trace-ffmpeg')).catch(error=>{console.error(error);process.exitCode=1})
}
module.exports={restore,requireArtifact}
