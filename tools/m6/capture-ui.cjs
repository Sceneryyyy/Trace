const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const {launch,delay}=require('./cdp.cjs')

const root=path.resolve(__dirname,'../..')
const folder=path.join(root,'artifacts/capture','ui-'+Date.now())
const executable=process.env.TRACE_PACKAGE_EXE||require('electron')
const fixture=path.join(folder,'时频 检查.wav'), full=path.join(folder,'含音频.tracecapture'), data=path.join(folder,'仅分析.tracecapture')
const report={status:'running',checks:[]}
let session
fs.mkdirSync(folder,{recursive:true})

function waveFixture(){
 const rate=48000, frames=20*rate, bytes=frames*4, wav=Buffer.alloc(44+bytes)
 wav.write('RIFF');wav.writeUInt32LE(36+bytes,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*4,28)
 wav.writeUInt16LE(4,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(bytes,40)
 for(let frame=0;frame<frames;frame++){
  const f=frame<16.5*rate?1000:3000
  wav.writeInt16LE(Math.round(8000*Math.sin(2*Math.PI*frame*f/rate)),44+frame*4)
  wav.writeInt16LE(Math.round(5000*Math.sin(2*Math.PI*frame*2000/rate)),46+frame*4)
 }
 fs.writeFileSync(fixture,wav)
}
const wait=async (fn,label)=>{
 for(const started=Date.now();Date.now()-started<35000;){const value=await fn();if(value)return value;await delay(40)}
 throw Error('Timeout: '+label)
}
const check=label=>{report.checks.push(label);console.log('PASS',label)}
async function start(profile,{save,open,argument}={}){
 const userData=path.join(folder,profile),args=process.env.TRACE_PACKAGE_EXE?[]:[path.join(root,'out-trace/main/index.js')]
 fs.mkdirSync(userData,{recursive:true})
 fs.writeFileSync(path.join(userData,'trace-settings.json'),JSON.stringify({monitoringRequested:false}))
 process.env.TRACE_TEST_IMPORT_FILES=JSON.stringify([fixture])
 if(save)process.env.TRACE_TEST_CAPTURE_SAVE=save;else delete process.env.TRACE_TEST_CAPTURE_SAVE
 if(open)process.env.TRACE_TEST_CAPTURE_OPEN=open;else delete process.env.TRACE_TEST_CAPTURE_OPEN
 if(argument)args.push(argument)
 return launch(executable,folder,{userData,args,bounds:{x:10,y:10,width:1024,height:700}})
}
function waitPlayback(c,match=()=>true){
 return wait(async()=>{
  const p=(await c.state()).playback
  if(p?.analysisPhase==='failed')throw Error(p.analysisError)
  return p?.analysisPhase==='ready'&&match(p)?p:null
 },'file analysis')
}
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const digest=file=>fs.existsSync(file)&&fs.statSync(file).size>0&&hash(file)

async function main(){
 waveFixture()
 const original=hash(fixture)
 session=await start('sender',{save:full});let c=session.cdp
 const info=(await c.request('app.info')).data
 report.version=info.version;report.packaged=info.packaged
 assert.equal(info.version,require('../../package.json').version)
 const [{id}]=(await c.request('imports.choose')).data.accepted
 await wait(async()=>{const item=(await c.state()).imports.find(x=>x.id===id);if(item?.status==='failed')throw Error(item.error);return item?.status==='ready'},'source import')
 await c.request('file.open',{takeId:id,role:'source'})
 const file=await waitPlayback(c),playbackId=file.id,selection={startFrame:'720000',endFrame:'864000'}
 await c.request('playback.seek',{playbackId,positionFrame:'744000',resume:false})
 await c.request('playback.window',{playbackId,startFrame:'672000',endFrame:'912000',pixelWidth:700})
 await c.request('playback.selection',{playbackId,...selection,loop:false})
 const marker={id:'abcdef00-0000-4000-8000-000000000001',label:'15 至 18 秒',comment:'左右声道有独立测试音',createdAt:'2026-12-03T00:00:00Z',...selection}
 await c.request('markers.save',{playbackId,marker})
 await c.click('.report-button')
 await c.click('.capture-export button[type=submit], .capture-export button:not([type])')
 await wait(()=>digest(full),'UI export')
 await wait(()=>c.evaluate("document.querySelector('.capture-feedback')?.textContent.includes('已导出')"),'export feedback')
 await c.screenshot(path.join(folder,'export.png'))
 check('From the report UI, export the full 20-second recording with selection, view and marker')
 await session.close();session=null
 const movedFixture=fixture+'.original'
 fs.renameSync(fixture,movedFixture)

 session=await start('receiver',{argument:full,save:data});c=session.cdp
 const opened=await waitPlayback(c,x=>x.readonlyCapture)
 assert.equal(opened.positionFrame,'744000')
 assert.deepEqual(opened.selection,selection)
 assert.equal(opened.startFrame,'672000');assert.equal(opened.endFrame,'912000')
 assert.equal(opened.totalFrames,'960000')
 assert.deepEqual((await c.request('markers.list',{playbackId:opened.id})).data.markers,[marker])
 await c.request('playback.volume',{playbackId:opened.id,gain:0})
 if((await c.state()).deviceId){
  await c.evaluate('window.trace.onSnapshot(s=>{window.captureTestPlayback=s.playback});true')
  await c.request('playback.play',{playbackId:opened.id})
  await wait(()=>c.evaluate('window.captureTestPlayback?.phase==="playing"&&Number(window.captureTestPlayback.positionFrame)>744000'),'actual playback clock')
  await c.request('playback.pause',{playbackId:opened.id})
  check('Packaged audio opens in a fresh Trace profile and advances on the actual playback clock')
 }else check('Packaged audio opens in a fresh Trace profile; no playback endpoint available')
 await wait(async()=>(await c.state()).playback?.selectionAnalysis?.phase==='ready','selection measurement')
 await c.request('capture.export',{playbackId:opened.id,mode:'analysis',selection:true})
 assert(digest(data))
 check('Export analysis without audio for exactly the original 15–18 second range')
 await session.close();session=null

 session=await start('analysis-reader',{open:data});c=session.cdp
 await wait(async()=>{
  if(await c.evaluate('!document.querySelector(".library-panel").hidden'))return true
  await c.click('#workbench-file')
  return false
 },'file library')
 await wait(()=>c.evaluate("(()=>{const b=document.querySelector('.capture-library-actions button');if(!b?.checkVisibility()||b.disabled)return false;b.click();return true})()"),'open button')
 const preview=await wait(async()=>(await c.state()).capturePreview,'opened analysis package')
 assert(!(await c.state()).playback)
 assert.deepEqual(preview.manifest.scope,selection)
 assert(!Object.keys(preview.manifest.files).some(name=>name.startsWith('audio/')))
 await wait(()=>c.evaluate('Boolean(document.querySelector(".capture-spectrum"))'),'visible raw spectrum')
 const spectrum=preview.manifest.spectrum,rate=preview.manifest.source.sampleRate,archiveId=(await c.state()).captureOpenedId
 const peak=async (seconds,channel)=>{
  const first=Math.round((seconds*rate-Number(spectrum.firstFrame))/spectrum.hop)
  return c.evaluate(`window.trace.request({protocolVersion:1,requestId:crypto.randomUUID(),expectedStateRevision:0,command:'capture.slice',payload:{archiveId:${JSON.stringify(archiveId)},first:${first},channel:${channel}}}).then(r=>{if(!r.ok)throw Error(r.error.message);const a=r.data.values.subarray(0,${spectrum.bins});let best=0;for(let i=1;i<a.length;i++)if(a[i]>a[best])best=i;return {status:r.data.statuses[0],frequency:best*${rate}/${spectrum.fftSize}}})`)
 }
 for(const [seconds,channel,frequency] of [[15.5,0,1000],[17.5,0,3000],[17.5,1,2000]]){
  const actual=await peak(seconds,channel)
  assert.equal(actual.status,1)
  assert(Math.abs(actual.frequency-frequency)<=rate/spectrum.fftSize)
 }
 const geometry=await c.evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth,plot:document.querySelector('.capture-spectrum').getBoundingClientRect().width})")
 assert(geometry.scroll<=geometry.width&&geometry.plot>400)
 await c.screenshot(path.join(folder,'analysis.png'))
 check('A third fresh profile uses the file-library picker and reads the exported FFT values at 15.5 and 17.5 seconds')
 assert.equal(hash(movedFixture),original)
 report.archives={full:hash(full),analysis:hash(data)}
 report.status='pass'
}

main().catch(error=>{report.status='fail';report.error=String(error);console.error(error);process.exitCode=1})
 .finally(async()=>{
  if(session)await session.close().catch(error=>{report.closeError=String(error);report.status='fail';process.exitCode=1})
  fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2))
  console.log('TRACE_CAPTURE_UI',report.status,folder)
 })
