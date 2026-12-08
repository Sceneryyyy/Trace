// Real React client rendering in an isolated Chromium page; no Trace hardware.
const fs=require('node:fs/promises'),path=require('node:path'),{execFileSync}=require('node:child_process'),assert=require('node:assert/strict'),{build}=require('esbuild')
const {browserPage}=require('./browser.cjs')
const root=path.resolve(__dirname,'../..')
async function main(){
 const base=path.join(root,'artifacts/cloud-regression');await fs.mkdir(base,{recursive:true})
 const folder=await fs.mkdtemp(path.join(base,'selector-')),source=path.join(folder,'probe.jsx'),bundle=path.join(folder,'probe.js')
 await fs.writeFile(source,`
 import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
 import {publishSnapshot,useSnapshotSelector} from ${JSON.stringify(path.join(root,'src/trace/renderer/snapshotStore.ts'))};
 import {useChromeFlags} from ${JSON.stringify(path.join(root,'src/trace/renderer/viewModel.ts'))};
 let renders=0,chromeRenders=0;
 const inputs={state:{revision:0,deviceId:'device',active:true,error:null},devices:[],windowDraft:null,recordWindow:{mode:'all',start:'0',end:'0'},seconds:30};
 function Probe({factor}){const v=useSnapshotSelector(s=>({active:s?.active,scaled:Number(s?.positionFrame||0)*factor}),(a,b)=>a.active===b.active&&a.scaled===b.scaled);renders++;return <span id="value">{v.scaled}</span>}
 function Chrome(){useChromeFlags(inputs);chromeRenders++;return null}
 const root=createRoot(document.getElementById('root'));const frame={active:true,positionFrame:'1',sourceKind:'live',sourceId:'device',format:{sampleRate:48000,channelCount:1},diagnostics:{replayFrames:'48000'},error:null,continuity:'complete'};
 flushSync(()=>publishSnapshot(frame));flushSync(()=>root.render(<><Probe factor={1}/><Chrome/></>));
 const before=renders,chromeBefore=chromeRenders;
 for(let i=0;i<30;i++)flushSync(()=>publishSnapshot({...frame,eventSequence:i}));
 const stable=renders-before,chromeStable=chromeRenders-chromeBefore;
 flushSync(()=>publishSnapshot({...frame,active:false}));const changed=renders-before-stable;
 flushSync(()=>root.render(<><Probe factor={2}/><Chrome/></>));const propValue=document.getElementById('value').textContent;
 const propBefore=renders;for(let i=0;i<10;i++)flushSync(()=>publishSnapshot({...frame,active:false,eventSequence:i}));
 const stableAfterProps=renders-propBefore;
 flushSync(()=>publishSnapshot({...frame,active:false,positionFrame:'2'}));const nextValue=document.getElementById('value').textContent;
 flushSync(()=>root.unmount());const unmountBefore=renders;publishSnapshot({...frame,positionFrame:'3'});
 window.__result={stable,chromeStable,changed,propValue,stableAfterProps,nextValue,afterUnmount:renders-unmountBefore};`)
 const plugins=process.argv.includes('--baseline')?[{name:'committed-selector',setup(b){b.onLoad({filter:/[\\/]snapshotStore\.ts$/},()=>({contents:execFileSync('git',['show','d2981fd:src/trace/renderer/snapshotStore.ts'],{cwd:root,encoding:'utf8'}),loader:'ts'}))}}]:[]
 await build({entryPoints:[source],outfile:bundle,bundle:true,platform:'browser',format:'iife',jsx:'automatic',plugins})
 await fs.writeFile(path.join(folder,'index.html'),'<!doctype html><meta charset="utf-8"><div id="root"></div><script src="probe.js"></script>')
 await browserPage(folder,'index.html',async browser=>{
  const result=await browser.evaluate('window.__result')
  await fs.writeFile(path.join(folder,'result.json'),JSON.stringify(result,null,2))
  assert.deepEqual(result,{stable:0,chromeStable:0,changed:1,propValue:'2',stableAfterProps:0,nextValue:'4',afterUnmount:0})
  console.log('SNAPSHOT_SELECTOR_PASS',JSON.stringify(result),folder)
 })
}
main().catch(e=>{console.error(e);process.exitCode=1})
