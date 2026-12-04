// Actual product React/CSS/CSP with simulated IPC. No native or physical-device claims.
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process'),{build}=require('esbuild'),{browserPage}=require('./browser.cjs')
const root=path.resolve(__dirname,'../..')
async function main(){
 const base=path.join(root,'artifacts/frontend');await fs.mkdir(base,{recursive:true});const folder=await fs.mkdtemp(path.join(base,'browser-'))
 await build({entryPoints:[path.join(__dirname,'frontend-fixture.jsx')],outfile:path.join(folder,'probe.js'),bundle:true,platform:'browser',format:'iife',jsx:'automatic',loader:{'.png':'dataurl','.woff':'dataurl','.woff2':'dataurl'}})
 const html=await fs.readFile(path.join(root,'src/trace/renderer/index.html'),'utf8'),csp=html.match(/<meta http-equiv="Content-Security-Policy"[^>]+>/)[0]
 await fs.writeFile(path.join(folder,'index.html'),'<!doctype html><meta charset="utf-8">'+csp+'<link rel="stylesheet" href="probe.css"><div id="root"></div><script src="probe.js"></script>')
 const report={status:'running',commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sourceDirty:Boolean(execFileSync('git',['status','--porcelain'],{cwd:root,encoding:'utf8'}).trim()),scope:'Actual React/CSS/production CSP; simulated IPC, metadata and device state only; no Windows/audio/user acceptance',checks:[],geometry:[],screenshots:[]}
 await browserPage(folder,'index.html',async c=>{
  const ev=c.evaluate,wait=c.wait
  const click=async selector=>{await wait('!!document.querySelector('+JSON.stringify(selector)+')');await ev('(()=>{const n=document.querySelector('+JSON.stringify(selector)+');if(n.disabled)throw Error("DISABLED "+'+JSON.stringify(selector)+');n.focus();n.click()})()');await c.delay(40)}
  const key=async(key,code=key)=>{await c.send('Input.dispatchKeyEvent',{type:'keyDown',key,code,text:key==='Enter'?'\r':key===' '?' ':undefined,windowsVirtualKeyCode:({Enter:13,Escape:27,Home:36,End:35,ArrowDown:40,ArrowUp:38,Tab:9,' ':32})[key]});await c.send('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:({Enter:13,Escape:27,Home:36,End:35,ArrowDown:40,ArrowUp:38,Tab:9,' ':32})[key]});await c.delay(30)}
  const select=async(selector,value)=>{await ev('(()=>{const n=document.querySelector('+JSON.stringify(selector)+');n.value='+JSON.stringify(value)+';n.dispatchEvent(new Event("change",{bubbles:true}))})()');await c.delay(50)}
  const input=async(selector,value)=>{await ev('(()=>{const n=document.querySelector('+JSON.stringify(selector)+');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(n,'+JSON.stringify(value)+');n.dispatchEvent(new Event("input",{bubbles:true}))})()');await c.delay(50)}
  const count=command=>ev('window.__calls.filter(c=>c.command==='+JSON.stringify(command)+').length')
  const shot=async name=>{const r=await c.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false}),p=path.join(folder,name+'.png');await fs.writeFile(p,Buffer.from(r.data,'base64'));report.screenshots.push(path.relative(root,p))}
  await wait('document.querySelectorAll("[data-instrument]").length===4')
  assert.equal(await ev('document.querySelectorAll(".instrument-heading button").length'),8)
  assert.equal(await ev('document.querySelector(".file-title .asset-format")'),null,'LIVE uses capture identity, never a synthetic file format')
  for(const [width,height] of [[1024,700],[1280,800],[1399,800],[1400,800],[1600,900]]){
   await c.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await c.delay(60)
   const geometry=await ev('(()=>{const r=n=>n.getBoundingClientRect().toJSON();return {width:innerWidth,context:r(document.querySelector(".workbench-heading")),buttons:[...document.querySelectorAll(".context-settings button,.transport button,.workspace-toolbar>button,.workspace-toolbar>select")].map(n=>({label:n.ariaLabel||n.textContent,rect:r(n)})),canvas:[...document.querySelectorAll(".instrument-content")].map(n=>({instrument:n.parentElement.dataset.instrument,rect:r(n)}))}})()')
   for(const button of geometry.buttons)assert(button.rect.left>=0&&button.rect.right<=width+1,JSON.stringify(button))
   const contextButtons=geometry.buttons.filter(b=>b.rect.top<geometry.context.bottom)
   for(let i=1;i<contextButtons.length;i++)assert(contextButtons[i].rect.left>=contextButtons[i-1].rect.right-1,'context buttons overlap')
   report.geometry.push(geometry);if(width===1024||width===1600)await shot('workbench-'+width)
  }
  report.checks.push('Default four instruments use 8 management buttons; context/transport bounded at 1024/1280/1399/1400/1600 CSS px')
  await click('[aria-label="波形更多操作"]');await wait('document.activeElement?.getAttribute("role")==="menuitem"');await key('End');assert.equal(await ev('document.activeElement.textContent'),'隐藏波形');await key('Home');await key('Enter');await wait('!!document.querySelector("[aria-label=波形设置]")');await key('Escape');await wait('!document.querySelector(".instrument-settings")');assert.equal(await ev('document.activeElement.ariaLabel'),'波形更多操作')
  await click('[aria-label="波形更多操作"]');await click('.action-menu button:last-child');assert.equal(await ev('document.querySelectorAll("[data-instrument=waveform]").length'),0);await click('.instrument-chooser');await click('[data-instrument-choice=waveform] input');await click('.instrument-chooser');await wait('!!document.querySelector("[data-instrument=waveform]")')
  report.checks.push('Instrument menus: arrows/Home/End/Enter, focus restore, hide and recover instrument')
  await click('[aria-label="采集设备设置"]');assert.equal(await ev('document.querySelector("[aria-label=\\"系统播放设备\\"]").disabled'),false);await click('[aria-label="关闭对话框"]')
  await ev('window.__publish({currentRecord:{id:"simulated-rec",phase:"recording"}})');await click('[aria-label="采集设备设置"]');assert.equal(await ev('document.querySelector("[aria-label=\\"系统播放设备\\"]").disabled'),true);await click('[aria-label="关闭对话框"]');await ev('window.__publish({currentRecord:null})')
  report.checks.push('Device configuration moved into dialog; live remains actionable and REC disables changing the source')
  await ev('window.__load({takeId:"record-0",role:"source"},{selection:{startFrame:"12000",endFrame:"24000"}})')
  await wait('!!document.querySelector(".timeline-tags [aria-keyshortcuts=M]")')
  const tagKey=(shiftKey=false)=>ev('document.activeElement.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyM",key:"m",shiftKey:'+shiftKey+',bubbles:true,cancelable:true}))')
  await tagKey();await wait('document.querySelectorAll(".timeline-tag-overview .point-tag").length===1')
  assert.equal(await ev('window.__calls.filter(x=>x.command==="markers.save").at(-1).payload.marker.startFrame'),'48000')
  assert.equal(await ev('window.__calls.filter(x=>x.command==="markers.save").at(-1).payload.marker.endFrame'),null)
  await tagKey(true);await wait('document.querySelectorAll(".timeline-tag-overview .range-tag").length===1')
  const tagRange=await ev('window.__calls.filter(x=>x.command==="markers.save").at(-1).payload.marker')
  assert.deepEqual([tagRange.startFrame,tagRange.endFrame],['12000','24000'])
  await click('.timeline-tag-overview .range-tag button');await wait('window.__state().playback.loop===true')
  await click('.timeline-tag-overview .point-tag button');await wait('window.__state().playback.outputReady===false')
  await click('.timeline-tag-actions button:last-of-type');await wait('!!document.querySelector("#report-section-markers:not([hidden])")')
  const tagWrites=await count('markers.save')
  await ev('document.querySelector("[aria-label=标记名称]").focus()');await tagKey();assert.equal(await count('markers.save'),tagWrites)
  await ev('Array.from(document.querySelectorAll(".review-markers button")).find(b=>b.textContent==="编辑").click()');await c.delay(40)
  await input('[aria-label="标记评论"]','可在保存后补充注释')
  await click('.review-editor button:first-of-type')
  await wait('window.__calls.filter(x=>x.command==="markers.save").at(-1).payload.marker.comment==="可在保存后补充注释"')
  await click('[aria-label="关闭对话框"]')
  await wait('Array.from(document.querySelectorAll(".timeline-tag-overview button")).some(b=>b.title.includes("可在保存后补充注释"))')
  report.checks.push('File tags: M creates a point despite selection; Shift+M marks a range; loop/jump, annotation refresh and input context preserved')
  if(!process.argv.includes('--batch-a')){
   await click('[data-open-files]');await click('[data-library-row="record-0"]');await click('.library-selected [aria-expanded]');await wait('!!document.querySelector("[aria-label=\\"录音文件版本\\"]")')
   const opens=await count('file.open'),plays=await count('playback.play')
   await select('[aria-label="录音文件版本"]','source:region-b');assert.equal(await count('file.open'),opens);assert.equal(await count('playback.play'),plays)
   assert.equal(await ev('document.querySelectorAll(".library-detail-content [data-analysis-role]").length'),1)
   await click('[data-file-open="source"]');await wait('window.__state().playback?.regionId==="region-b"');assert((await ev('document.querySelector(".file-title").textContent')).includes('96 kHz'));assert.equal(await count('playback.play'),plays)
   await select('[aria-label="录音文件版本"]','export:output-1');assert.equal(await count('file.open'),opens+1);await click('[data-export-play]');await wait('window.__state().playback?.exportId==="output-1"');assert((await ev('document.querySelector(".file-title .asset-format").textContent')).includes('MP3'))
   assert.equal(await ev('document.querySelectorAll(".export-actions>button").length'),2)
   await click('[aria-label="成品更多操作"]');assert.equal(await ev('document.querySelectorAll(".action-menu [data-remove-export]").length'),1);await key('Escape');assert.equal(await ev('document.activeElement.ariaLabel'),'成品更多操作')
   await select('[aria-label="录音文件版本"]','source:region-a');await click('[aria-label="原始文件更多操作"]');await click('[data-export-source="source"]');await wait('!!document.querySelector("[data-export-submit]")')
   assert.equal(await ev('window.__calls.filter(c=>c.command==="export.describe").at(-1).payload.regionId'),'region-a');await click('[aria-label="关闭对话框"]')
   await shot('selected-version-details');
   report.checks.push('One chosen source/region/output detail; selection never opens or plays; explicit inspect/export binds the selected version; output actions and focus preserved')
   await click('.library-categories button:nth-child(2)');await click('[data-import-id]');assert.equal(await ev('[...document.querySelectorAll(".library-detail-content button")].filter(n=>n.textContent==="重新定位").length'),1);await click('[aria-label="管理素材"]');assert.equal(await ev('[...document.querySelectorAll(".action-menu button")].filter(n=>n.textContent==="重新定位").length'),0);await key('Escape');await click('[aria-label="关闭音频文件"]')
   report.checks.push('Missing external asset has exactly one relocate action, with other management commands still reachable')
   await ev('window.__load({takeId:"record-0",role:"source"});window.__reports()');await click('.report-button');await wait('!!document.querySelector("[data-report-result]")');await select('[aria-label="报告任务"]','report-2');await click('.report-pages button:last-child')
   const beforeTasks=await count('report.prepare'),beforePlays=await count('playback.play')
   await click('[data-section="markers"]');await input('[aria-label="标记名称"]','保留的标记草稿');await input('[aria-label="标记评论"]','跨分区保持')
   await click('[data-section="chart"]');assert.equal(await ev('document.querySelectorAll(".review-chart button[data-chart-export]").length'),1)
   for(const kind of ['spectrum','spectrogram'])for(const format of ['svg','png']){await select('[aria-label="分析图类型"]',kind);await select('[aria-label="分析图格式"]',format);const saved=await count('chart.save');await click('[data-chart-export]');await wait('window.__calls.filter(c=>c.command==="chart.save").length==='+String(saved+1));await c.delay(30)}
   const saves=await ev('window.__calls.filter(c=>c.command==="chart.save")');assert.equal(saves.length,4);for(const save of saves.filter(s=>s.payload.format==='png'))assert(Buffer.from(save.payload.png,'base64').subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))
   await click('[data-section="report"]');assert.equal(await ev('document.querySelector("[aria-label=\\"报告任务\\"]").value'),'report-2');assert.equal(await ev('document.querySelector(".report-pages span").textContent'),'2 / 2')
   await click('[data-section="markers"]');assert.equal(await ev('document.querySelector("[aria-label=\\"标记名称\\"]").value'),'保留的标记草稿');assert.equal(await count('report.prepare'),beforeTasks);assert.equal(await count('playback.play'),beforePlays)
   await click('[data-section="chart"]');await ev('window.__holdChart()');const saved=await count('chart.save');await click('[data-chart-export]');await ev('window.__load({takeId:"record-1",role:"source"});window.__releaseChart()');await wait('!document.querySelector("[data-chart-export]").disabled');assert.equal(await count('chart.save'),saved)
   await shot('review-chart');
   report.checks.push('Report sections preserve draft, chosen report and event page; four graph/format outputs work under product CSP; stale prepared graph cannot save after a source switch')
   await click('[aria-label="关闭对话框"]')
   await click('[aria-label="设置与帮助"]');assert.equal(await ev('document.querySelector("#modal-title").textContent'),'设置与帮助');const themes=await count('view.theme');await click('[data-theme-choice="ocean"]');await click('[data-section="behavior"]');await click('[aria-label="录音中退出确认"]');await click('[data-section="help"]');assert.equal(await count('view.theme'),themes);assert.equal(await ev('document.documentElement.dataset.traceTheme'),'ocean');assert.equal(await ev('document.querySelectorAll("[aria-label=\\"显示设置波形倍率\\"]").length'),0)
   await ev('document.querySelector(".categorized-settings .primary-button").focus()');await key('Tab');assert.equal(await ev('document.activeElement.ariaLabel'),'关闭对话框');await shot('settings-help');await click('[data-section="about"]');assert((await ev('document.querySelector("#settings-section-about").textContent')).includes(JSON.parse(await fs.readFile(path.join(root,'package.json'),'utf8')).version));await click('[data-section="display"]');assert.equal(await ev('document.querySelector("[data-theme-choice=ocean]").getAttribute("aria-checked")'),'true');await click('[aria-label="关闭对话框"]');await wait('document.documentElement.dataset.traceTheme==="trace-green"')
   await click('[aria-label="设置与帮助"]');await click('[data-theme-choice="ocean"]');await click('[data-section="behavior"]');await click('[aria-label="录音中退出确认"]');await click('.categorized-settings .primary-button');await wait('!document.querySelector(".trace-modal")');assert.equal(await ev('window.__state().instrumentTheme'),'ocean');assert.equal(await ev('window.__state().confirmExitWhileRecording'),false)
   report.checks.push('Settings categories preserve theme/behavior drafts, close restores saved theme, apply persists explicit choices, no duplicate wave-gain editor, About matches package version')
   await ev('window.__layout("comparison");window.__publish({reference:undefined})');await wait('!!document.querySelector(".reference-empty")');assert.equal(await ev('document.querySelector("[aria-label=\\"参考偏移秒\\"]")'),null);await ev('window.__reference()');await wait('!!document.querySelector(".reference-ranges")');assert.equal(await ev('document.querySelector("[aria-label=\\"参考偏移秒\\"]").checkVisibility()'),false);await click('.reference-ranges summary');await click('[aria-label="参考偏移秒"]');await input('[aria-label="参考偏移秒"]','0.125');await ev('document.querySelector("[aria-label=\\"参考偏移秒\\"]").blur()');await c.delay(50);assert.equal(await ev('window.__calls.filter(c=>c.command==="reference.configure").at(-1).payload.offsetNs'),'125000000');await click('.reference-ranges summary');assert.equal(await ev('document.querySelector("[aria-label=\\"参考偏移秒\\"]").value'),'0.125')
   await shot('reference-comparison');
   report.checks.push('Reference empty state guides selection; offsets/ranges are advanced, folding them preserves the configured value')
   await ev('window.__layout("time-frequency")');await wait('!!document.querySelector(".spectrogram-toolbar")');await click('.spectrogram-toolbar [aria-pressed="false"]');await wait('!!document.querySelector("[aria-label=\\"3D 视角\\"]")');assert.equal(await ev('document.querySelector("[aria-label=\\"声谱图时间窗\\"]").getClientRects().length'),0);await select('[aria-label="3D 视角"]','top');assert.equal(await ev('window.__state().spectrogramSettings.surface.pitch'),85)
   await click('[aria-label="最大化声谱图"]');assert.equal(await ev('document.querySelector("[aria-label=\\"声谱图时间窗\\"]").getClientRects().length'),1);await click('.surface-options summary');assert.equal(await ev('document.querySelector("[aria-label=\\"3D 显示高度\\"]").getClientRects().length'),1)
   const parametersPlay=await count('playback.play');await ev('document.querySelector(".surface-options summary").focus()');await key(' ','Space');assert.equal(await count('playback.play'),parametersPlay);await shot('spectrogram-maximized');await click('[aria-label="恢复声谱图"]')
   report.checks.push('3D camera selection, advanced view settings, one visible shared time-window editor, standalone/maximized access, parameter Space never starts playback')
   await ev('window.__layout("recorder");window.__load({takeId:"record-0",role:"source"},{analysisPhase:"analyzing"})');await wait('!!document.querySelector(".current-file-feedback")');assert.equal(await ev('document.querySelectorAll(".analysis-feedback progress").length'),1);assert.equal(await ev('document.querySelectorAll(".analysis-feedback-compact").length'),2)
   await ev('window.__publish({error:"DEVICE_INVALIDATED",playback:{...window.__state().playback,error:"OUTPUT_FAILED"}})');await wait('!!document.querySelector("[data-feedback-kind=capture]")&&!!document.querySelector("[data-feedback-kind=file]")');assert.equal(await ev('document.querySelector("[data-feedback-kind=file]").dataset.feedbackSource'),await ev('window.__state().playback.id'));await ev('window.__publish({error:null,playback:{...window.__state().playback,error:null,analysisPhase:"ready"}})');await wait('!document.querySelector(".current-file-feedback")&&!document.querySelector("[data-feedback-kind=capture]")&&!document.querySelector("[data-feedback-kind=file]")')
   await click('[aria-label="测量目标"]');assert.equal(await ev('document.querySelector(".target-advanced").open'),false);await select('[aria-label="目标预设"]','custom');assert.equal(await ev('document.querySelector(".target-advanced").open'),true);await click('[aria-label="关闭对话框"]')
   report.checks.push('One main analysis progress plus compact local states; capture/file faults remain independently visible with source identity; custom targets expand on demand')
   await ev('window.__publish({currentRecord:{id:"simulated-rec",phase:"recording"}})');await click('[data-open-files]');await click('.library-categories button:first-child');await click('[data-library-row="record-0"]');if(!await ev('!!document.querySelector(".library-detail-content")'))await click('.library-selected [aria-expanded]');await select('[aria-label="录音文件版本"]','source:region-a');const stops=await count('record.stop');await click('[aria-label="原始文件更多操作"]');assert.equal(await ev('document.activeElement.getAttribute("role")'),'menu');await key('Escape');assert.equal(await count('record.stop'),stops);await click('[aria-label="关闭音频文件"]');await ev('window.__publish({currentRecord:null})')
   report.checks.push('An all-disabled menu remains keyboard dismissible; Escape closes it without stopping REC')
   for(const scale of [1.5,2]){await c.send('Emulation.setDeviceMetricsOverride',{width:1024,height:700,deviceScaleFactor:scale,mobile:false});await c.delay(80);await shot('compact-scale-'+scale)}


  }
  assert.deepEqual(await ev('window.__uiErrors'),[]);assert.deepEqual(await ev('window.__cspViolations'),[])
 });report.status='passed';await fs.writeFile(path.join(base,'browser-report.json'),JSON.stringify(report,null,2)+'\n');console.log('Frontend browser checks passed: '+report.checks.length)
}
main().catch(e=>{console.error(e);process.exitCode=1})
