const fs=require('fs'),path=require('path'),assert=require('assert/strict'),crypto=require('crypto'),{launch,delay}=require('../m6/cdp.cjs');
const root=path.resolve(__dirname,'../..'),folder=path.join(root,'artifacts/m11/ui-'+Date.now()),takes=path.join(folder,'takes'),userData=path.join(folder,'user-data'),destination=path.join(folder,'exports');
fs.mkdirSync(takes,{recursive:true});fs.mkdirSync(userData);const fixture=require('../m4/fixture.cjs')(takes);fixture.document.name='M11 目标与报告测试';fs.writeFileSync(path.join(fixture.folder,'session.json'),JSON.stringify(fixture.document));fs.writeFileSync(path.join(userData,'trace-settings.json'),JSON.stringify({monitoringRequested:false,confirmExitWhileRecording:false}));
const report={folder,status:'running',checks:[],geometry:[],formats:[]},pass=s=>{report.checks.push(s);console.log('PASS',s)};let session,c;
async function wait(fn,label,max=30000){for(const begin=Date.now();Date.now()-begin<max;){const v=await fn();if(v)return v;await delay(20)}throw Error('Timeout '+label)}
const clickText=text=>c.evaluate('([...document.querySelectorAll(".trace-modal button,#workbench-report:not([hidden]) button")].find(b=>b.textContent==='+JSON.stringify(text)+')||{click(){throw Error("button missing")}}).click()');
const ready=id=>wait(async()=>{const j=(await c.state()).reportJobs.find(j=>j.id===id);if(j?.phase==='failed')throw Error(j.error);return j?.phase==='ready'?j:null},'report '+id);
async function start(){process.env.TRACE_TEST_REPORT_DEST=destination;process.env.TRACE_TEST_CONFIRM_CACHE_CLEAR='1';return launch(process.env.TRACE_PACKAGE_EXE||require('electron'),folder,{userData,recordDirectory:takes,scale:Number(process.env.TRACE_UI_SCALE||1),args:process.env.TRACE_PACKAGE_EXE?[]:[path.join(root,'out-trace/main/index.js')],bounds:{x:30,y:30,width:1280,height:800}})}
async function fit(label){for(const [width,height]of [[1024,700],[1264,761]]){await c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:Number(process.env.TRACE_UI_SCALE||1),mobile:false});await delay(30);const g=await c.evaluate('({document:document.documentElement.scrollWidth,width:innerWidth,panels:[...document.querySelectorAll(".trace-modal,#workbench-report:not([hidden])")].map(e=>({width:e.clientWidth,scroll:e.scrollWidth}))})');assert(g.document<=g.width+1,label+' horizontal overflow');for(const p of g.panels)assert(p.scroll<=p.width+1,label+' panel overflow');report.geometry.push({label,width,height,...g});if(width===1024)await c.screenshot(path.join(folder,label+'-small.png'))}}
async function markerMenu(selector){
 const point=await wait(()=>c.evaluate('(()=>{const n=document.querySelector('+JSON.stringify(selector)+');if(!n||n.disabled)return null;n.scrollIntoView({block:"nearest"});const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()'),'marker card')
 for(const type of ['mousePressed','mouseReleased'])await c.send('Input.dispatchMouseEvent',{type,button:'right',buttons:type==='mousePressed'?2:0,clickCount:1,...point})
 await wait(()=>c.evaluate('Boolean(document.querySelector(".action-menu [role=menuitem]"))'),'marker menu')
}
async function captureSmoke(){
 await c.evaluate('window.__frame=null;window.trace.onSnapshot(s=>window.__frame=s);true')
 await c.click('.monitor-button')
 await wait(()=>c.evaluate('window.__frame?.active&&Number(window.__frame.diagnostics.replayFrames)>96000'),'WASAPI cache')
 assert.equal(await c.evaluate('Boolean(document.querySelector(".transport .play-button,.transport [data-open-files]"))'),false)
 assert.equal(await c.evaluate('document.querySelector(".monitor-button").nextElementSibling.textContent'),'保存缓存')
 await c.evaluate('document.activeElement.blur()');await c.key('Space',' ',32);await delay(150)
 assert.equal(Boolean((await c.state()).playback),false)
 assert.equal((await c.state()).active,true)
 await c.click('[data-instrument="waveform"] .time-ruler')
 const inspected=await wait(async()=>{const f=(await c.state()).playback;return f?.temporary?f:null},'real-time ruler inspection')
 assert.equal(Boolean(inspected.outputReady),false)
 await wait(()=>c.evaluate('document.querySelector("#workbench-live").getAttribute("aria-current")==="page"&&Boolean(document.querySelector(".return-latest"))'),'ruler remains in live module')
 await c.click('.return-latest');await wait(async()=>!(await c.state()).playback,'return to latest capture')
 pass('Clicking the live ruler opens a silent history window in the live module; Return to Latest resumes the rolling view')
 await c.click('.timeline-tags [aria-keyshortcuts="M"]')
 const liveMarkers=await wait(async()=>{const value=(await c.state()).liveMarkers;return value?.latest?value:null},'live marker')
 const marker=liveMarkers.latest
 await wait(()=>c.evaluate(`Number(window.__frame?.diagnostics.replayEndFrame)>${Number(marker.startFrame)+liveMarkers.sampleRate}`),'cache includes playable audio after the point marker')
 const beforeLiveSave=new Set((await c.state()).recordings.map(r=>r.id))
 const epoch=await c.evaluate('window.__frame.epochId')
 await c.evaluate('window.__openedDuringSave=false;window.__stopSaveWatch=window.trace.onState(s=>{if(s.playback)window.__openedDuringSave=true});true')
 await c.click('.file-export-button')
 const direct=await wait(async()=>(await c.state()).recordings.find(r=>!beforeLiveSave.has(r.id)&&r.status==='ready'),'live cache saved')
 await wait(()=>c.evaluate('document.querySelector(".operation-notice")?.textContent.includes("已保存")'),'live save notice')
 assert.equal(await c.evaluate('window.__stopSaveWatch();window.__openedDuringSave'),false)
 assert.equal((await c.state()).active,true);assert.equal(await c.evaluate('window.__frame.epochId'),epoch)
 await c.click('.operation-notice button:first-of-type')
 const directView=await wait(async()=>{const f=(await c.state()).playback;return f?.takeId===direct.id&&f.analysisPhase==='ready'?f:null},'notice opens saved cache')
 const directMarkers=(await c.request('markers.list',{playbackId:directView.id})).data.markers
 assert.equal(directMarkers[0]?.id,marker.id);assert.equal(Boolean(directView.outputReady),false)
 await markerMenu('.point-tag .timeline-tag-text');await c.click('.action-menu [role=menuitem]:first-child')
 await wait(()=>c.evaluate('document.activeElement.matches(".timeline-tag-editor input")'),'marker editor focused')
 await c.evaluate('(()=>{const n=document.querySelector(".timeline-tag-editor input");Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(n,"右键编辑实测");n.dispatchEvent(new Event("input",{bubbles:true}))})()')
 await c.click('.timeline-tag-editor button[type=submit]')
 await wait(async()=>(await c.request('markers.list',{playbackId:directView.id})).data.markers[0]?.label==='右键编辑实测','renamed marker saved')
 await markerMenu('[aria-label="编辑标记：右键编辑实测"]');await c.screenshot(path.join(folder,'marker-context-menu.png'));await c.click('.action-menu .danger-action')
 await wait(async()=>(await c.request('markers.list',{playbackId:directView.id})).data.markers.length===0,'saved marker removed')
 await c.request('file.open',{takeId:direct.id,role:'source'})
 const reopenedDirect=await wait(async()=>{const f=(await c.state()).playback;return f?.takeId===direct.id&&f.id!==directView.id&&f.analysisPhase==='ready'?f:null},'reopened marker source')
 assert.equal((await c.request('markers.list',{playbackId:reopenedDirect.id})).data.markers.length,0)
 pass('Right-click rename and delete work on a saved marker and the deletion survives reopening')
 await c.click('#workbench-live');await wait(async()=>!(await c.state()).playback,'back to live')
 await wait(()=>c.evaluate('window.__frame?.sourceKind==="live"'),'live snapshot after closing the file')
 assert.equal(await c.evaluate('window.__frame.epochId'),epoch)
 pass('Saving a live cache retains the capture epoch and remains on LIVE until View is clicked; the saved marker survives')
 await c.click('[aria-label="实时缓存标记"] .timeline-tag-actions button:nth-of-type(2)')
 const frozen=await wait(async()=>{const f=(await c.state()).playback;return f?.temporary&&f.analysisPhase==='ready'?f:null},'frozen cache')
 assert.equal(Boolean(frozen.outputReady),false)
 await wait(()=>c.evaluate('Boolean(document.querySelector(".transport .play-button")&&!document.querySelector(".transport [data-open-files]")&&document.querySelector("#workbench-live").getAttribute("aria-current")==="page")'),'live cache transport')
 const markers=(await c.request('markers.list',{playbackId:frozen.id})).data.markers
 assert.equal(markers.length,1)
 await c.request('playback.selection',{playbackId:frozen.id,startFrame:'0',endFrame:'4800',loop:false})
 await c.click('.timeline-tag-actions [aria-keyshortcuts="Shift+M"]')
 await c.request('playback.volume',{playbackId:frozen.id,gain:0})
 await c.click('.range-tag .timeline-tag-navigate')
 await wait(async()=>{const f=(await c.state()).playback;return f?.outputReady&&f.loop&&f.selection?.endFrame==='4800'},'loop marker starts native playback')
 await c.click('.point-tag .timeline-tag-navigate')
 await wait(async()=>{const f=(await c.state()).playback;return f?.outputReady&&!f.loop&&!f.selection&&BigInt(f.positionFrame)>=BigInt(markers[0].startFrame)},'point marker exits loop and starts native playback')
 assert.equal(await c.evaluate('document.querySelector("#workbench-live").getAttribute("aria-current")'),'page')
 await c.click('.transport .play-button')
 await wait(async()=>{const s=await c.state();return s.active&&!s.playback.outputReady},'pausing point playback restores monitoring')
 pass('Both timeline marker buttons start WASAPI playback; point playback exits the previous loop and remains in LIVE')
 await c.request('playback.selection',{playbackId:frozen.id,startFrame:'0',endFrame:'4800',loop:false})
 await markerMenu('.range-tag .timeline-tag-text');await c.click('.action-menu .danger-action')
 await wait(async()=>(await c.request('markers.list',{playbackId:frozen.id})).data.markers.length===1,'temporary loop removed')
 assert.deepEqual((await c.state()).playback.selection,{startFrame:'0',endFrame:'4800'})
 pass('Deleting a loop marker from frozen cache preserves the current selection and the other marker')
 const range={startFrame:'0',endFrame:frozen.totalFrames}
 await c.request('playback.selection',{playbackId:frozen.id,...range,loop:true})
 await c.request('playback.volume',{playbackId:frozen.id,gain:0})
 await c.click('.play-button')
 await wait(()=>c.evaluate('window.__frame?.playback?.phase==="playing"&&Number(window.__frame.positionFrame)>0'),'WASAPI review')
 assert.equal(await c.evaluate('document.querySelector("#workbench-live").getAttribute("aria-current")'),'page')
 await c.click('#workbench-file')
 await wait(async()=>{const s=await c.state();return s.active&&!s.playback.outputReady},'file browser pauses cache playback')
 await wait(()=>c.evaluate('document.querySelector("#workbench-file").getAttribute("aria-current")==="page"&&!document.querySelector(".library-panel").hidden'),'file module shows the library')
 await c.click('[aria-label="关闭音频文件"]');assert.equal(await c.evaluate('document.querySelector("#workbench-file").getAttribute("aria-current")'),'page')
 await c.click('#workbench-live');await wait(()=>c.evaluate('document.querySelector("#workbench-live").getAttribute("aria-current")==="page"'),'return to real-time cache')
 assert.equal((await c.state()).playback.id,frozen.id)
 pass('Real-time cache playback remains in LIVE; File browsing pauses the cache and returning preserves the frozen context')
 const existing=new Set((await c.state()).recordings.map(r=>r.id));await c.click('.file-export-button')
 const saved=await wait(async()=>(await c.state()).recordings.find(r=>!existing.has(r.id)&&r.status==='ready'),'saved cache selection')
 await c.request('file.open',{takeId:saved.id,role:'source'})
 const reopened=await wait(async()=>{const f=(await c.state()).playback;return f?.takeId===saved.id&&f.analysisPhase==='ready'?f:null},'saved cache reopened')
 await wait(()=>c.evaluate('document.querySelector("#workbench-file").getAttribute("aria-current")==="page"&&Boolean(document.querySelector(".transport [data-open-files]"))'),'saved cache belongs to file module')
 assert.equal(reopened.totalFrames,frozen.totalFrames)
 const persisted=(await c.request('markers.list',{playbackId:reopened.id})).data.markers
 assert.deepEqual(persisted.map(m=>[m.label,m.startFrame]),markers.map(m=>[m.label,m.startFrame]))
 await c.click('.point-tag .timeline-tag-navigate')
 await wait(()=>c.evaluate(`window.__frame?.sourceId===${JSON.stringify(reopened.id)}&&window.__frame.playback?.phase==="playing"&&Number(window.__frame.positionFrame)>${Number(persisted[0].startFrame)}`),'saved point marker advances the native file cursor')
 await c.click('.transport .play-button')
 await wait(async()=>{const s=await c.state();return s.active&&!s.playback.outputReady},'pausing saved marker playback restores monitoring')
 pass('Point marker playback advances the saved recording cursor in the File module')
 pass('LIVE Space keeps capture active; explicit cache inspection stays silent until playback, then save and reopen retain the marker')
 const recordPosition=()=>c.evaluate('(()=>{const r=document.querySelector(".record-button").getBoundingClientRect();return [r.x,r.y]})()')
 const originalPosition=await recordPosition();await c.click('.record-button')
 const take=await wait(async()=>{const r=(await c.state()).currentRecord;return r?.phase==='recording'?r:null},'live REC')
 const written=await wait(()=>c.evaluate('Number(window.__frame?.recording?.writtenFrames)||0'),'written frames')
 await c.click('.report-button');await wait(()=>c.evaluate('document.querySelector(".top-status [role=status]").textContent==="REC"'),'report REC')
 assert.deepEqual(await recordPosition(),originalPosition)
 await wait(()=>c.evaluate(`Number(window.__frame?.recording?.writtenFrames)>${written}`),'continued recording in report')
 await c.click('#workbench-live');await wait(()=>c.evaluate('document.querySelector("#workbench-report").hidden'),'return to live')
 await c.click('.report-button');await c.click('.record-button')
 const recorded=await wait(async()=>(await c.state()).recordings.find(r=>r.id===take.id&&r.status==='ready'),'stop recording from report')
 assert(Number(recorded.frames)>written)
 pass('REC and stop stay visible and fixed across navigation; real written frames advance in Report and Stop finalizes the take')
}
async function main(){
 session=await start();c=session.cdp;await wait(async()=>!!(await c.state()).targetSettings,'target settings');await c.evaluate('window.__frame=null;window.trace.onSnapshot(s=>window.__frame=s);true');
 await c.request('file.open',{takeId:fixture.document.sessionId,role:'source'});let file=await wait(async()=>{const f=(await c.state()).playback;return f?.analysisPhase==='ready'?f:null},'file');const before=(await c.state()).analysisJobs.find(j=>j.id===file.analysisId);
 await c.click('[aria-label="设置与帮助"]');await c.click('#settings-section-tab-targets');await c.click('.target-settings input[type=checkbox]');await c.evaluate('(()=>{const e=document.querySelector("[aria-label=目标预设]");e.value="ebu-qc-2023";e.dispatchEvent(new Event("change",{bubbles:true}))})()');await fit('targets');await c.screenshot(path.join(folder,'target-settings.png'));await clickText('应用目标');await wait(async()=>(await c.state()).targetSettings.preset==='ebu-qc-2023','preset');await c.click('[aria-label="关闭对话框"]');
 const configured=(await c.state()).targetSettings;assert.equal(configured.enabled,true);assert.equal(configured.integrated.tolerance,.2);assert.deepEqual((await c.state()).analysisJobs.find(j=>j.id===file.analysisId).summary,before.summary);await wait(()=>c.evaluate('document.querySelector(".target-strip")?.textContent.includes("I 整段")'),'target strip');await wait(()=>c.evaluate('Number(document.querySelector(".loudness-panel canvas")?.dataset.targetMarkers)>0'),'visible excursion markers');await fit('workbench');pass('Target controls apply a versioned preset without modifying the cached measurements');
 await c.click('.report-button');await clickText('生成报告');let job=await wait(async()=>(await c.state()).reportJobs?.[0],'created');await ready(job.id);const whole=(await c.request('report.get',{reportId:job.id})).data;assert.deepEqual(whole.summary,before.summary);assert.equal(whole.rows,800);assert(whole.events>0);await wait(()=>c.evaluate('Boolean(document.querySelector("[data-report-result]"))'),'report UI');await fit('report');await c.screenshot(path.join(folder,'whole-report.png'));pass('A real report worker generates the whole-file result and events from the existing native cache');
 const event=whole.eventPreview.map((e,index)=>({e,index})).sort((a,b)=>BigInt(a.e.startFrame)<BigInt(b.e.startFrame)?-1:1)[0];await c.click('.report-event-scroll button');await wait(async()=>(await c.state()).playback.positionFrame===event.e.startFrame,'event cursor');await wait(()=>c.evaluate('document.querySelector("#workbench-report").hidden'),'return to timeline');assert.equal((await c.state()).playback.outputReady,false);pass('An event row locates the shared timeline without starting audio playback');
 await c.request('playback.window',{playbackId:file.id,startFrame:'0',endFrame:'48000',pixelWidth:700});const initial=(await c.state()).playback
 await wait(()=>c.evaluate('document.querySelector(".timeline-window-slider").getAttribute("aria-disabled")==="false"'),'overview enabled');
 const overview=await c.evaluate('document.querySelector(".timeline-window-slider").getBoundingClientRect().toJSON()')
 const scrollY=Math.round(overview.top+overview.height/2)
 await c.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:Math.round(overview.left+12),y:scrollY})
 await c.send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:Math.round(overview.left+overview.width*.72),y:scrollY})
 await c.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:Math.round(overview.left+overview.width*.72),y:scrollY})
 const panned=await wait(async()=>{const f=(await c.state()).playback;return Number(f.startFrame)>240000?f:null},'panned native window');assert.equal(BigInt(panned.endFrame)-BigInt(panned.startFrame),48000n);assert.equal(panned.positionFrame,initial.positionFrame);assert.equal(panned.outputReady,false)
 await wait(()=>c.evaluate('window.__frame?.fileView?.startFrame==='+JSON.stringify(panned.startFrame)),'panned snapshot');await c.screenshot(path.join(folder,'global-timeline.png'))
 await c.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:Math.round(overview.left+12),y:scrollY,deltaX:0,deltaY:-120})
 const wheeled=await wait(async()=>{const f=(await c.state()).playback;return Number(f.startFrame)===Number(panned.startFrame)-11520?f:null},'wheel pans native window')
 assert.equal(wheeled.positionFrame,panned.positionFrame);assert.equal(Number(wheeled.endFrame)-Number(wheeled.startFrame),48000)
 const ruler=await c.evaluate('document.querySelector(".timeline-tag-ruler").getBoundingClientRect().toJSON()'),x=Math.round(ruler.left+ruler.width*.25),y=Math.round(ruler.top+ruler.height/2)
 for(const type of ['mousePressed','mouseReleased'])await c.send('Input.dispatchMouseEvent',{type,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1,x,y})
 const located=await wait(async()=>{const f=(await c.state()).playback;return Math.abs(Number(f.positionFrame)-Number(f.totalFrames)/4)<1000?f:null},'overview seek');assert(Number(located.startFrame)<=Number(located.positionFrame)&&Number(located.positionFrame)<=Number(located.endFrame));assert.equal(located.outputReady,false)
 await wait(()=>c.evaluate('window.__frame?.positionFrame==='+JSON.stringify(located.positionFrame)),'located snapshot');pass('Drag and hover wheel pan the native-backed viewport without a seek; ruler click brings a distant frame into view silently');
 await c.request('playback.selection',{playbackId:file.id,startFrame:'48000',endFrame:'240000',loop:false});const selected=await wait(async()=>{const f=(await c.state()).playback;return f.selectionAnalysis?.phase==='ready'?f.selectionAnalysis:null},'selection');
 await c.click('.report-button');await clickText('生成报告');job=await wait(async()=>{const j=(await c.state()).reportJobs?.[0];return j?.scope.kind==='selection'?j:null},'selection report');await ready(job.id);const selection=(await c.request('report.get',{reportId:job.id})).data;assert.equal(selection.analysis.frames,'192000');assert.deepEqual(selection.summary,selected.summary);assert.notEqual(selection.summary.integratedToCursor.value,whole.summary.integratedToCursor.value);assert.equal(selection.source.scope.startFrame,'48000');pass('Selection reports independently integrate from the selected start and retain original-source coordinates');
 await c.request('targets.configure',{settings:{...configured,preset:'custom',integrated:{target:-20,tolerance:1}}});await wait(()=>c.evaluate('Boolean(document.querySelector(".report-stale"))'),'stale target message');assert.deepEqual((await c.request('report.get',{reportId:job.id})).data,selection);pass('Changing targets marks existing reports as old while preserving their frozen values');
 await clickText('导出报告');await wait(async()=>{const j=(await c.state()).reportJobs.find(j=>j.id===job.id);if(j.exportState?.phase==='failed')throw Error(j.exportState.error);return j.exportState?.phase==='ready'},'export');const output=(await c.state()).reportJobs.find(j=>j.id===job.id).exportState.directory;report.exportDirectory=output;assert.deepEqual(fs.readdirSync(output).sort(),['events.csv','history.csv','report.html','summary.csv']);const history=fs.readFileSync(path.join(output,'history.csv'),'utf8').trim().split(/\r?\n/);assert.equal(history.length,801);assert.equal(history[1].split(',')[0],'48000');pass('Report export creates a complete new HTML/CSV bundle with the selected scope');
 await clickText('返回时间轴');const cancelled=(await c.request('report.prepare',{playbackId:file.id,scope:'whole'})).data.reportId;await c.request('report.cancel',{reportId:cancelled});await wait(async()=>(await c.state()).reportJobs.find(j=>j.id===cancelled).phase==='cancelled','cancel');const retry=(await c.request('report.retry',{reportId:cancelled})).data.reportId;await c.request('file.close');await ready(retry);pass('Cancellation and retry work, and closing the viewed file does not cancel an independent report');
 await c.request('library.clearCache',{takeId:fixture.document.sessionId});assert.equal((await c.state()).reportJobs.length,0);assert(fs.existsSync(path.join(output,'report.html')));for(const a of fixture.document.assets)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(fixture.folder,a.relativePath))).digest('hex'),a.hash);pass('Cache cleanup with a test-only confirmation removes private references and preserves exported reports and source audio');
 for(const preset of [{format:'wav',encoding:'pcm24',sampleRate:96000},{format:'mp3',sampleRate:44100,bitrate:192},{format:'aac',container:'m4a',sampleRate:48000,bitrate:192},{format:'aac',container:'adts',sampleRate:48000,bitrate:192}]){
  const created=(await c.request('export.start',{takeId:fixture.document.sessionId,role:'source',preset})).data.jobId;await wait(async()=>{const j=(await c.state()).exportJobs.find(j=>j.id===created);if(j?.phase==='failed')throw Error(j.error);return j?.phase==='ready'},'encode '+preset.format,60000);await c.request('file.open',{takeId:fixture.document.sessionId,role:'export',exportId:created});const f=await wait(async()=>{const f=(await c.state()).playback;return f?.analysisPhase==='ready'?f:null},'format analysis');
  for(const scope of ['whole','selection']){if(scope==='selection'){await c.request('playback.selection',{playbackId:f.id,startFrame:String(f.sampleRate),endFrame:String(f.sampleRate*5),loop:false});await wait(async()=>(await c.state()).playback.selectionAnalysis?.phase==='ready','encoded selection')}
   const expected=scope==='whole'?(await c.state()).analysisJobs.find(j=>j.id===f.analysisId).summary:(await c.state()).playback.selectionAnalysis.summary,id=(await c.request('report.prepare',{playbackId:f.id,scope})).data.reportId;await ready(id);const result=(await c.request('report.get',{reportId:id})).data;assert.deepEqual(result.summary,expected);assert.equal(result.analysis.frames,scope==='whole'?f.totalFrames:String(f.sampleRate*4));assert(result.analysis.mediaIdentity);report.formats.push({preset,scope,frames:result.analysis.frames,format:result.source.format,mediaIdentity:result.analysis.mediaIdentity,i:result.summary.integratedToCursor.value})}
 }
 for(const a of fixture.document.assets)assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(fixture.folder,a.relativePath))).digest('hex'),a.hash);pass('96 kHz WAV, MP3, M4A and ADTS reports match their own whole/selection caches and media identities');
 await session.close();session=null;session=await start();c=session.cdp;await wait(async()=>(await c.state()).targetSettings.integrated.target===-20,'target restart');assert.equal((await c.state()).targetSettings.enabled,true);assert.deepEqual((await c.state()).reportJobs||[],[]);pass('Targets survive restart while transient preview jobs do not masquerade as saved reports');
 if(process.env.TRACE_UI_CAPTURE_SMOKE==='1')await captureSmoke()
 report.status='pass';
}
main().catch(e=>{report.status='fail';report.error=String(e);report.stack=e.stack;console.error(e);process.exitCode=1}).finally(async()=>{if(session)await session.close().catch(e=>{report.status='fail';report.closeError=String(e);process.exitCode=1});fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));fs.writeFileSync(path.join(root,'artifacts/m11/ui-latest.json'),JSON.stringify(report,null,2));console.log('M11_UI',report.status,report.checks.length,folder)});
