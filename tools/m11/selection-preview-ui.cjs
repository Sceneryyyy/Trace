const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {launch,delay}=require('../m6/cdp.cjs'),fixture=require('../m4/fixture.cjs')
const root=path.resolve(__dirname,'../..'),folder=path.join(root,'artifacts/m11/selection-preview-'+Date.now()),takes=path.join(folder,'takes')
const userData=path.join(folder,'user-data')
const impulses=[{start:10,frequency:130},{start:120,frequency:186},{start:123,frequency:103}]
const first=fixture(takes,{seconds:[60,60,8],sample:(at,channel)=>{
 const step=impulses.find(s=>at>=s.start&&at<s.start+.4)
 if(!step)return 0
 const elapsed=at-step.start
 return .16*Math.exp(-13*elapsed)*Math.sin(2*Math.PI*step.frequency*elapsed+channel*.05)
}})
const other=fixture(takes,{directory:'other-recording'})
fs.mkdirSync(userData,{recursive:true})
fs.writeFileSync(path.join(userData,'trace-settings.json'),JSON.stringify({monitoringRequested:false,confirmExitWhileRecording:false}))
const report={status:'running',folder,checks:[],ranges:[]}
let session,c
async function wait(fn,label,timeout=30000){
 for(const start=Date.now();Date.now()-start<timeout;){const result=await fn();if(result)return result;await delay(20)}
 throw Error('Timeout '+label)
}
function pass(message){report.checks.push(message);console.log('PASS',message)}
const view=async()=>(await c.state()).playback
const canvas='[data-instrument="waveform"] canvas[aria-label="文件波形定位"]'
const tools='.timeline-selection-tools'
const pressSwitch=()=>c.key('BracketRight',']',221)
const inView=({startFrame,endFrame,selection})=>({startFrame,endFrame,selection})
async function setWindow(id,start,end){
 const range={startFrame:String(start*48000),endFrame:String(end*48000)}
 await c.request('playback.window',{playbackId:id,...range,pixelWidth:900})
 await wait(()=>c.evaluate(`window.__previewFrames.at(-1)?.fileView?.startFrame===${JSON.stringify(range.startFrame)}&&window.__previewFrames.at(-1)?.fileView?.endFrame===${JSON.stringify(range.endFrame)}`),'window rendered')
}
async function drag(start,end){
 const rect=await c.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(canvas)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height}})()`)
 const x=value=>rect.left+36+(rect.width-46)*value,y=rect.top+rect.height/2
 for(const [type,fraction,buttons] of [['mousePressed',start,1],['mouseMoved',end,1],['mouseReleased',end,0]]){
   await c.send('Input.dispatchMouseEvent',{type,x:x(fraction),y,button:'left',buttons,clickCount:1})
 }
}
async function playing(target,start){
 return wait(async()=>{const f=await view();return f.selectionPreview===target&&f.phase==='playing'&&f.selection?.startFrame!==start?f:null},target+' starts')
}
async function ended(id,range,generation){
 await wait(async()=>{const f=await view();if(f.error)throw Error(f.error);return f.id===id&&f.phase==='paused'&&!f.outputReady},'native one-shot finishes')
 const hit=await c.evaluate(`window.__previewFrames.findLast(s=>s.playback?.phase==='ended'&&s.positionFrame===${JSON.stringify(range.endFrame)}&&(${JSON.stringify(generation??null)}===null||s.playback.generation===${JSON.stringify(generation??null)}))`)
 assert(hit,'missing exact ended frame at '+range.endFrame)
 assert.equal(BigInt(hit.playback.submittedFrames),BigInt(range.endFrame)-BigInt(range.startFrame))
 assert.equal(hit.playback.presentedStreamFrames,hit.playback.submittedFrames)
 assert.equal(hit.playback.loops,'0')
 report.ranges.push({range,presentedFrames:hit.playback.presentedStreamFrames})
}
;(async()=>{
 const executable=process.env.TRACE_PACKAGE_EXE||require('electron')
 session=await launch(executable,folder,{userData,recordDirectory:takes,args:process.env.TRACE_PACKAGE_EXE?[]:[path.join(root,'out-trace/main/index.js')],bounds:{x:30,y:30,width:1280,height:800}})
 c=session.cdp
 await c.evaluate('window.__previewFrames=[];window.trace.onSnapshot(s=>{if(s.playback){window.__previewFrames.push({positionFrame:s.positionFrame,playback:s.playback,fileView:s.fileView});if(window.__previewFrames.length>240)window.__previewFrames.shift()}});true')
 await c.request('file.open',{takeId:first.document.sessionId,role:'source'})
 const f=await wait(async()=>{const value=await view();if(value.analysisError)throw Error(value.analysisError);return value.analysisPhase==='ready'&&value},'synthetic 128 second recording analysis',90000)
 const id=f.id
 await c.request('playback.volume',{playbackId:id,gain:.2})
 await setWindow(id,8,13)
 await c.click(tools+' button:nth-of-type(2)')
 await drag(.34,.64)
 const a=(await playing('selection')).selection
 assert(Number(a.startFrame)/48000<10&&Number(a.endFrame)/48000>10.4)
 await ended(id,a)
 assert.deepEqual((await view()).selection,a)
 await c.click(tools+' button:nth-of-type(3)')
 await wait(async()=>Boolean((await view()).selectionReference),'reference pinned')
 assert.deepEqual((await view()).selectionReference,a)
 pass('Selection mode previews the first footstep once and keeps its exact range for pinning')
 await setWindow(id,118,125)
 await drag(.22,.46)
 const b=(await playing('selection',a.startFrame)).selection
 assert(Number(b.startFrame)/48000<120&&Number(b.endFrame)/48000>120.4)
 const candidate=inView(await view())
 await pressSwitch()
 await playing('reference')
 const reference=await wait(()=>c.evaluate(`window.__previewFrames.findLast(s=>s.playback?.playing&&BigInt(s.positionFrame)>=BigInt('${a.startFrame}')&&BigInt(s.positionFrame)<BigInt('${a.endFrame}')&&s.fileView?.cursorFrame)`),'reference is presenting while cursor stays on B')
 assert.equal(BigInt(reference.positionFrame)-BigInt(reference.playback.presentedStreamFrames),BigInt(a.startFrame))
 assert(BigInt(reference.fileView.cursorFrame)>=BigInt(b.startFrame))
 assert.deepEqual(inView(reference.fileView),candidate)
 assert.deepEqual(inView(await view()),candidate)
 const overviewCursor=await c.evaluate('Number(document.querySelector(".timeline-overview-position").style.left.replace("%",""))')
 assert(overviewCursor>90,'overview cursor moved away from the candidate')
 await c.screenshot(path.join(folder,'reference-while-viewing-candidate.png'))
 await pressSwitch()
 await playing('selection')
 const restarted=await wait(()=>c.evaluate(`window.__previewFrames.findLast(s=>s.playback?.playing&&BigInt(s.playback.generation)>BigInt('${reference.playback.generation}'))`),'candidate starts from its own range')
 assert.equal(BigInt(restarted.positionFrame)-BigInt(restarted.playback.presentedStreamFrames),BigInt(b.startFrame))
 await ended(id,b)
 assert.deepEqual(inView(await view()),candidate)
 pass('The same key interrupts playback both ways, restarts each target at its own start, and leaves B in view')
 await drag(.67,.91)
 const third=(await playing('selection',b.startFrame)).selection
 assert(Number(third.startFrame)/48000<123&&Number(third.endFrame)/48000>123.4)
 const thirdView=inView(await view())
 await pressSwitch()
 await playing('reference')
 await ended(id,a)
 assert.deepEqual(inView(await view()),thirdView)
 assert.deepEqual((await view()).selectionReference,a)
 pass('Dragging the third footstep still switches back to the original reference')
 await c.send('Emulation.setDeviceMetricsOverride',{width:1024,height:700,deviceScaleFactor:1,mobile:false})
 assert(await c.evaluate('document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector(".timeline-selection-tools").scrollWidth<=document.querySelector(".timeline-selection-tools").clientWidth+1'))
 await c.screenshot(path.join(folder,'selection-controls-1024.png'))
 await c.request('file.open',{takeId:other.document.sessionId,role:'source'})
 assert.equal((await view()).selectionReference,undefined)
 await pressSwitch()
 assert.equal((await view()).outputReady,false)
 pass('Opening another recording clears the reference and makes the switch key inactive')
 const clean=await wait(async()=>{const f=await view();return f?.analysisPhase==='ready'&&f},'second recording analysis')
 const deviceId=(await c.state()).deviceId
 await c.request('live.start',{deviceId})
 await wait(async()=>(await c.state()).active,'monitoring requested before short preview')
 // Shorter than one WASAPI period on typical devices. The renderer can miss the
 // playing phase entirely, so check the final sample clock for this generation.
 const short={startFrame:'48001',endFrame:'48065'}
 const shortFrame=(await c.request('playback.previewSelection',{playbackId:clean.id,...short})).state.playback
 await ended(clean.id,short,shortFrame.generation)
 await wait(async()=>{const current=await c.state();return current.active&&current.monitoringRequested&&!current.playback.outputReady},'monitoring resumes after one-shot')
 assert.deepEqual((await view()).selection,short)
 pass('A 64-frame one-shot completes on the exact WASAPI frame and restores requested monitoring')
 await c.request('record.start')
 await wait(async()=>Boolean((await c.state()).currentRecord),'recording')
 for(const [name,payload] of [['playback.previewSelection',{playbackId:id,...a}],['playback.switchSelectionPreview',{playbackId:id}]]){
   await assert.rejects(c.request(name,payload),/RECORDING_ACTIVE/)
 }
 await c.request('record.stop')
 pass('Recording blocks preview and A/B playback')
 report.status='passed'
})().catch(error=>{report.status='failed';report.error=String(error.stack||error);console.error(error);process.exitCode=1})
 .finally(async()=>{try{await session?.close()}catch(error){report.status='failed';report.shutdownError=String(error);process.exitCode=1}
 fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));console.log('SELECTION_PREVIEW',report.status,folder)})
