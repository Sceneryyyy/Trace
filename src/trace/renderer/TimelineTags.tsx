import {useCallback,useEffect,useRef,useState} from 'react'
import type {ReviewMarker} from '../markerStore'
import type {Command,PlaybackView} from '../shared'
import {userError} from '../userErrors'
import {getSnapshot} from './snapshotStore'
import './timeline-tags.css'

type Request=(name:Command,payload?:Record<string,unknown>)=>Promise<unknown>
const stamp=(frame:string,rate:number)=>{
 const centis=Math.round(Number(frame)/rate*100)
 return String(Math.floor(centis/6000)).padStart(2,'0')+':'+((centis%6000)/100).toFixed(2).padStart(5,'0')
}

export function TimelineTags({file,recording,busy,blocked,request,manage,onNavigate}:{file:PlaybackView;recording:boolean;busy:boolean;blocked:boolean;request:Request;manage:()=>void;onNavigate:()=>void}){
 const [tags,setTags]=useState<ReviewMarker[]>([]),[pending,setPending]=useState(false),[status,setStatus]=useState('')
 const active=useRef(false),version=useRef(0),inFlight=useRef(false)
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 const readable=!file.temporary&&!file.error&&file.analysisPhase==='ready'&&!recording
 const editable=readable&&!file.readonlyCapture
 const id=file.id
 useEffect(()=>{
  if(!readable||blocked)return
  let valid=true;const tagVersion=++version.current
  void request('markers.list',{playbackId:id}).then(result=>{
   if(valid&&version.current===tagVersion)setTags((result as {markers:ReviewMarker[]}).markers)
  }).catch(error=>{if(valid&&version.current===tagVersion)setStatus(userError(error))})
  return()=>{valid=false}
 },[readable,blocked,id,request])
 const action=useCallback(async(name:'markers.save'|'markers.jump'|'markers.loop',payload:Record<string,unknown>,feedback:string)=>{
  if(inFlight.current)return
  inFlight.current=true
  if(name==='markers.save')version.current++
  setPending(true);setStatus('')
  try{
   const result=await request(name,{...payload,playbackId:id}) as {markers?:ReviewMarker[]}
   if(!active.current)return
   if(result.markers)setTags(result.markers)
   setStatus(feedback)
  }catch(error){if(active.current)setStatus(userError(error))}
  finally{inFlight.current=false;if(active.current)setPending(false)}
 },[id,request])
 const add=useCallback((loop:boolean)=>{
  if(!editable||busy||blocked||inFlight.current||loop&&!file.selection)return
  const snap=getSnapshot()
  const position=snap?.sourceId===id&&snap.playback?.generation===file.generation?snap.positionFrame:file.positionFrame
  const last=BigInt(file.totalFrames)-1n
  if(last<0n)return
  const startFrame=loop?file.selection!.startFrame:BigInt(position)>last?String(last):position
  const label=(loop?'循环标记 ':'点标记 ')+stamp(startFrame,file.sampleRate)
  const marker:ReviewMarker={id:crypto.randomUUID(),startFrame,endFrame:loop?file.selection!.endFrame:null,label,comment:'',createdAt:new Date().toISOString()}
  void action('markers.save',{marker},'已添加：'+label)
 },[editable,busy,blocked,file,id,action])
 useEffect(()=>{
  if(!editable||blocked)return
  const hotkey=(event:KeyboardEvent)=>{
   if(event.code!=='KeyM'||event.defaultPrevented||event.repeat||event.ctrlKey||event.metaKey||event.altKey||
      event.isComposing||event.target instanceof HTMLElement&&
      (event.target.isContentEditable||Boolean(event.target.closest('input,textarea,select,[role="textbox"],.library-panel'))))return
   if(event.shiftKey&&!file.selection){setStatus('先拖出一个选区，再添加循环标记。');return}
   event.preventDefault()
   add(event.shiftKey)
  }
  window.addEventListener('keydown',hotkey)
  return()=>window.removeEventListener('keydown',hotkey)
 },[editable,blocked,file.selection,add])
 if(file.temporary)return null
 const percent=(frame:string)=>Math.max(0,Math.min(100,Number(frame)/Math.max(1,Number(file.totalFrames))*100))
 return <section className="timeline-tags" aria-label="整段音频标记">
  <div className="timeline-tag-actions">
   <strong>Tag</strong>
   {!file.readonlyCapture&&<>
    <button aria-keyshortcuts="M" disabled={!editable||busy||pending} title="在当前游标加点标记（M）" onClick={()=>add(false)}>＋ 点标记</button>
    <button aria-keyshortcuts="Shift+M" disabled={!editable||busy||pending||!file.selection} title="选区起止作为循环标记（Shift+M）" onClick={()=>add(true)}>＋ 循环标记</button>
   </>}
   <button disabled={!readable||pending} onClick={manage}>{file.readonlyCapture?'查看标记':'管理 / 注释'} {tags.length>0&&'('+tags.length+')'}</button>
   {pending||status?<small role="status">{pending?'正在处理标记…':status}</small>:null}
  </div>
  {readable&&tags.length>0&&<div className="timeline-tag-overview" aria-label="整段音频标记概览">
   {tags.map(tag=>{
    const looping=tag.endFrame!==null
    const selected=looping&&file.loop&&file.selection?.startFrame===tag.startFrame&&file.selection.endFrame===tag.endFrame
    const title=(looping?'循环试听：':'定位：')+tag.label+(tag.comment?' · '+tag.comment:'')
    return <div className={looping?'range-tag':'point-tag'} key={tag.id} style={{left:percent(tag.startFrame)+'%',width:looping?Math.max(0,percent(tag.endFrame!)-percent(tag.startFrame))+'%':undefined}}>
     <button aria-label={title} aria-pressed={looping?selected:undefined} title={title} disabled={busy||pending} onClick={()=>{onNavigate();void action(looping?'markers.loop':'markers.jump',{markerId:tag.id},title)}}><span aria-hidden="true">{looping?'↻':'◆'}</span></button>
    </div>
   })}
  </div>}
 </section>
}
