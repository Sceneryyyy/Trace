import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import type {ReviewMarker} from '../markerStore'
import type {Command,PlaybackView,TraceState} from '../shared'
import {userError} from '../userErrors'
import {defaultMarkerShortcuts,markerTimeLabel as stamp,type MarkerShortcuts,type MarkerShortcutResult} from '../markerShortcuts'
import {selectionTimeLabel} from './time'
import {getSnapshot} from './snapshotStore'
import {OverviewRuler,OverviewWindow} from './TimelineOverview'
import {ActionMenuPopup} from './ActionMenu'
import {TransportIcon} from './FileControls'
import './timeline-tags.css'

type Request=(name:Command,payload?:Record<string,unknown>)=>Promise<unknown>
type ShortcutProps={shortcuts?:MarkerShortcuts;globalActive?:boolean;shortcutResult?:MarkerShortcutResult}
function localMarkerKey(event:KeyboardEvent):string|undefined {
 if(event.defaultPrevented||event.repeat||event.metaKey||event.isComposing||
    event.target instanceof HTMLElement&&(event.target.isContentEditable||event.target.closest('input,textarea,select,[role="textbox"],.library-panel,.action-menu')))return
 const key=event.code.replace(/^(?:Key|Digit)/,'')
 return [event.ctrlKey?'Ctrl':'',event.altKey?'Alt':'',event.shiftKey?'Shift':'',key].filter(Boolean).join('+')
}

export function LiveTags({active,available,busy,blocked,deviceId,markers,request,shortcuts=defaultMarkerShortcuts,globalActive,shortcutResult}:{active:boolean;available:boolean;busy:boolean;blocked:boolean;deviceId:string;markers:TraceState['liveMarkers'];request:Request}&ShortcutProps){
 const [draft,setDraft]=useState<ReviewMarker|null>(null)
 const [status,setStatus]=useState('')
 const locked=busy||blocked
 const add=useCallback(()=>{
  if(!active||!available||locked)return
  const snap=getSnapshot(),end=snap?.diagnostics.replayEndFrame
  if(!snap||snap.sourceKind!=='live'||snap.sourceId!==deviceId||!snap.active||snap.error||typeof end!=='string'||BigInt(end)===0n)return
  const {sourceId,epochId,measurementEpoch}=snap
  setStatus('')
  void request('markers.liveAdd',{sourceId,epochId,measurementEpoch,sampleRate:snap.format.sampleRate,positionFrame:(BigInt(end)-1n).toString()})
   .catch(error=>setStatus(userError(error)))
 },[active,available,locked,deviceId,request])
 useEffect(()=>{
  if(locked||!active||!available||globalActive)return
  const hotkey=(event:KeyboardEvent)=>{if(localMarkerKey(event)===shortcuts.point){event.preventDefault();add()}}
  window.addEventListener('keydown',hotkey,true)
  return()=>window.removeEventListener('keydown',hotkey,true)
 },[active,available,locked,add,globalActive,shortcuts.point])
 useEffect(()=>{if(shortcutResult?.playbackId===null)setStatus(shortcutResult.success?shortcutResult.message:userError(shortcutResult.message))},[shortcutResult])
 const latest=markers?.latest
 const editing=draft&&draft.id===latest?.id
 const save=()=>{
  if(!editing||locked||!active)return
  const {id,label,comment}=draft
  void request('markers.liveAnnotate',{markerId:id,label,comment}).then(()=>{setDraft(null);setStatus('已保存备注')}).catch(error=>setStatus(userError(error)))
 }
 return <section className="timeline-tags" aria-label="实时缓存标记">
  <div className="timeline-tag-actions">
   <strong>实时标记</strong>
   <button type="button" aria-keyshortcuts={shortcuts.point.replace('Ctrl','Control')} title={'点标记（'+shortcuts.point+'）'} disabled={!active||!available||locked} onClick={add}>＋ 点标记</button>
   <button type="button" disabled={!available||locked} onClick={()=>void request('live.replay').catch(error=>setStatus(userError(error)))}>打开缓存</button>
   {latest&&markers?<button type="button" className="timeline-live-latest" disabled={!active||locked} aria-expanded={Boolean(editing)} onClick={()=>{setDraft(latest);setStatus('')}} title={latest.comment||'编辑最近标记的名称与备注'}>{stamp(latest.startFrame,markers.sampleRate)} · {latest.label}{latest.comment?' · '+latest.comment:''}</button>:null}
   {markers?.count?<span className="timeline-tag-scope">缓存中 {markers.count} 个标记</span>:null}
   {status&&<small role="status">{status}</small>}
  </div>
  {editing&&<form className="timeline-tag-editor" aria-label="编辑实时标记" onSubmit={event=>{event.preventDefault();save()}} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();setDraft(null)}}}>
   <fieldset disabled={!active||locked}>
    <label>名称<input autoFocus maxLength={80} required value={draft.label} onChange={event=>setDraft({...draft,label:event.target.value})}/></label>
    <label className="timeline-tag-comment">备注<textarea rows={2} maxLength={500} value={draft.comment} onChange={event=>setDraft({...draft,comment:event.target.value})}/></label>
    <button type="submit" disabled={!draft.label.trim()}>保存标记</button>
    <button type="button" onClick={()=>setDraft(null)}>取消</button>
   </fieldset>
  </form>}
 </section>
}

const cardWidth = 196
const laneHeight = 40
const secondsText = (seconds:number) => seconds.toFixed(6).replace(/\.?0+$/, '')
const rulerLabel = (seconds:number) => seconds < 60 ? `${secondsText(seconds)} s` : stamp(String(seconds), 1)

function rulerTicks(start:number, duration:number, width:number) {
 const end = start + duration
 const targetStep = duration / Math.max(1, Math.floor(width / 110))
 const scale = 10 ** Math.floor(Math.log10(targetStep))
 const step = scale * ([1, 2, 5, 10].find(value => value * scale >= targetStep) ?? 10)
 const ticks = [{seconds:start, left:0}]
 for (let tick = Math.floor(start / step) + 1; tick * step < end; tick++) {
  const seconds = tick * step
  const left = (seconds - start) / duration * 100
  if (left * width / 100 >= 76 && (100 - left) * width / 100 >= 76) ticks.push({seconds, left})
 }
 ticks.push({seconds:end, left:100})
 return ticks
}

function placeTags(tags:ReviewMarker[], frames:number, width:number) {
 const occupied: {left:number; right:number}[][] = []
 const x = (frame:string) => Number(frame) / frames * width
 return tags.map(tag => {
  const start = x(tag.startFrame)
  const end = tag.endFrame === null ? start : x(tag.endFrame)
  const left = Math.min(start, Math.max(0, width - cardWidth))
  const right = Math.max(end, Math.min(width, left + cardWidth))
  let lane = occupied.findIndex(row => row.every(item => right + 6 <= item.left || left >= item.right + 6))
  if (lane === -1) { lane = occupied.length; occupied.push([]) }
  occupied[lane].push({left, right})
  return {tag, start, end, left, lane}
 })
}

export function TimelineTags({file,recording,busy,blocked,request,manage,onNavigate,seek,changeWindow,selectionMode,setSelectionMode,run,shortcuts=defaultMarkerShortcuts,globalActive,shortcutResult}:{file:PlaybackView;recording:boolean;busy:boolean;blocked:boolean;request:Request;manage:()=>void;onNavigate:()=>void;seek:(frame:string)=>void;changeWindow:Parameters<typeof OverviewWindow>[0]['change'];selectionMode:boolean;setSelectionMode:(enabled:boolean)=>void;run:(name:Command,payload:Record<string,unknown>)=>void}&ShortcutProps){
 const [tags,setTags]=useState<ReviewMarker[]>([]),[pending,setPending]=useState(false),[status,setStatus]=useState('')
 const [draft,setDraft]=useState<{marker:ReviewMarker;start:string;end:string}|null>(null)
 const [menu,setMenu]=useState<{markerId:string;anchor:HTMLButtonElement;point:{left:number;top:number}}|null>(null)
 const [trackWidth,setTrackWidth]=useState(0)
 const [lanesExpanded,setLanesExpanded]=useState(false)
 const track=useRef<HTMLDivElement>(null)
 const editorTrigger=useRef<HTMLButtonElement>(null)
 const editorName=useRef<HTMLInputElement>(null)
 const active=useRef(false),version=useRef(0),inFlight=useRef(false)
 useEffect(()=>{active.current=true;return()=>{active.current=false}},[])
 const readable=!file.error&&file.analysisPhase==='ready'&&!recording
 const editable=readable&&!file.readonlyCapture
 const locked=busy||pending||blocked
 useEffect(()=>{if(locked||!editable)setMenu(null)},[locked,editable])
 const closeMenu=useCallback((restore=false)=>{
  setMenu(null)
  if(restore&&menu?.anchor.isConnected)menu.anchor.focus({preventScroll:true})
 },[menu])
 const id=file.id
 const shortcutUpdate=shortcutResult?.playbackId===id&&shortcutResult.success?shortcutResult.sequence:0
 useEffect(()=>{if(shortcutResult?.playbackId===id)setStatus(shortcutResult.success?shortcutResult.message:userError(shortcutResult.message))},[id,shortcutResult])
 const frames=Number(file.totalFrames)
 const offset=file.timeOffsetSeconds??0
 const duration=frames/file.sampleRate
 const hasTrack=duration>0
 const timelineDisabled=blocked||busy||Boolean(file.error)||file.phase==='preparing'
 useEffect(()=>{
  const element=track.current
  if(!element)return
  const observer=new ResizeObserver(([entry])=>setTrackWidth(entry.contentRect.width))
  observer.observe(element)
  return()=>observer.disconnect()
 },[hasTrack])
 const ticks=useMemo(()=>hasTrack?rulerTicks(offset,duration,trackWidth):[],[hasTrack,offset,duration,trackWidth])
 const placements=useMemo(()=>frames>0&&trackWidth>0?placeTags(tags,frames,trackWidth):[],[tags,frames,trackWidth])
 useEffect(()=>{
  if(!readable||blocked)return
  let valid=true;const tagVersion=++version.current
  void request('markers.list',{playbackId:id}).then(result=>{
   if(valid&&version.current===tagVersion)setTags((result as {markers:ReviewMarker[]}).markers)
  }).catch(error=>{if(valid&&version.current===tagVersion)setStatus(userError(error))})
  return()=>{valid=false}
 },[readable,blocked,id,request,shortcutUpdate])
 const action=useCallback(async(name:'markers.save'|'markers.remove'|'markers.jump'|'markers.loop',payload:Record<string,unknown>,feedback:string)=>{
  if(inFlight.current)return
  inFlight.current=true
  if(name==='markers.save'||name==='markers.remove')version.current++
  setPending(true);setStatus('')
  try{
   const result=await request(name,{...payload,playbackId:id}) as {markers?:ReviewMarker[]}|null
   if(!active.current)return
   if(result?.markers)setTags(result.markers)
   setStatus(feedback)
   return true
  }catch(error){if(active.current)setStatus(userError(error))}
  finally{inFlight.current=false;if(active.current)setPending(false)}
 },[id,request])
 const add=useCallback((loop:boolean)=>{
  if(!editable||busy||blocked||inFlight.current||loop&&!file.selection)return
  const snap=getSnapshot()
  const position=snap?.sourceId===id&&snap.playback?.generation===file.generation?(snap.fileView?.cursorFrame??snap.positionFrame):file.positionFrame
  const last=BigInt(file.totalFrames)-1n
  if(last<0n)return
  const startFrame=loop?file.selection!.startFrame:BigInt(position)>last?String(last):position
  const label=(loop?'循环标记 ':'点标记 ')+stamp(startFrame,file.sampleRate)
  const marker:ReviewMarker={id:crypto.randomUUID(),startFrame,endFrame:loop?file.selection!.endFrame:null,label,comment:'',createdAt:new Date().toISOString()}
  void action('markers.save',{marker},'已添加：'+label)
 },[editable,busy,blocked,file,id,action])
 useEffect(()=>{
  if(!editable||blocked||globalActive)return
  const hotkey=(event:KeyboardEvent)=>{
   const key=localMarkerKey(event),loop=key===shortcuts.loop
   if(!loop&&key!==shortcuts.point)return
   event.preventDefault()
   if(loop&&!file.selection){setStatus('先拖出一个选区，再添加循环标记。');return}
   add(loop)
  }
  window.addEventListener('keydown',hotkey,true)
  return()=>window.removeEventListener('keydown',hotkey,true)
 },[editable,blocked,file.selection,add,globalActive,shortcuts.point,shortcuts.loop])
 if(file.temporary&&recording)return null
 const menuMarker=menu&&tags.find(marker=>marker.id===menu.markerId)
 const markerSeconds=(frame:string)=>secondsText(Number(frame)/file.sampleRate+offset)
 const edit=(marker:ReviewMarker,trigger:HTMLButtonElement)=>{
  editorTrigger.current=trigger
  setDraft({marker,start:markerSeconds(marker.startFrame),end:marker.endFrame===null?'':markerSeconds(marker.endFrame)})
  setStatus('')
  requestAnimationFrame(()=>editorName.current?.focus({preventScroll:true}))
 }
 const remove=async(marker:ReviewMarker)=>{
  if(!editable||locked)return
  if(await action('markers.remove',{markerId:marker.id},'已删除标记：'+marker.label)){
   setDraft(current=>current?.marker.id===marker.id?null:current)
   requestAnimationFrame(()=>track.current?.querySelector<HTMLElement>('.timeline-tag-ruler')?.focus({preventScroll:true}))
  }
 }
 const closeEditor=()=>{
  setDraft(null)
  requestAnimationFrame(()=>editorTrigger.current?.focus())
 }
 const save=async()=>{
  if(!draft||!editable||locked||!draft.marker.label.trim())return
  const parse=(text:string,original:string)=>{
   if(text===markerSeconds(original))return original
   if(!/^\d+(?:\.\d{1,6})?$/.test(text.trim()))return null
   const frame=Math.round((Number(text)-offset)*file.sampleRate)
   return Number.isSafeInteger(frame)&&frame>=0&&frame<=frames?String(frame):null
  }
  const startFrame=parse(draft.start,draft.marker.startFrame)
  const endFrame=draft.marker.endFrame===null?null:parse(draft.end,draft.marker.endFrame)
  if(startFrame===null||(draft.marker.endFrame!==null&&(endFrame===null||BigInt(endFrame)<=BigInt(startFrame)))){
   setStatus('请输入时间轴范围内的秒数，循环结束时间须晚于起点。')
   return
  }
  const marker={...draft.marker,startFrame,endFrame}
  if(await action('markers.save',{marker},'已保存标记'))closeEditor()
 }
 return <section className="timeline-tags" aria-label={file.temporary?'冻结缓存时间轴':'整段音频时间轴'}>
  <div className="timeline-tag-actions">
   <strong>全局时间轴</strong>
   <span className="timeline-tag-scope">{file.temporary?'冻结缓存':'整段音频'}</span>
   {!file.readonlyCapture&&<>
    <button aria-keyshortcuts={shortcuts.point.replace('Ctrl','Control')} disabled={!editable||locked} title={'在当前游标加点标记（'+shortcuts.point+'）'} onClick={()=>add(false)}>＋ 点标记</button>
    <button aria-keyshortcuts={shortcuts.loop.replace('Ctrl','Control')} disabled={!editable||locked||!file.selection} title={'选区起止作为循环标记（'+shortcuts.loop+'）'} onClick={()=>add(true)}>＋ 循环标记</button>
   </>}
   {!file.temporary&&<button className="timeline-manage-tags" disabled={!readable||pending} onClick={manage}>{file.readonlyCapture?'查看标记':'管理 / 注释'} {tags.length>0&&'('+tags.length+')'}</button>}
   {placements.some(tag=>tag.lane>0)&&<button className="timeline-more-lanes" type="button" aria-controls="timeline-marker-lanes" aria-expanded={lanesExpanded||Boolean(draft)} onClick={()=>setLanesExpanded(open=>!open)} disabled={Boolean(draft)} title={lanesExpanded||draft?'收起至一行':'展开全部标记'}>{lanesExpanded||draft?'收起':'全部标记'} · {tags.length}</button>}
   {pending||status?<small role="status">{pending?'正在处理标记…':status}</small>:null}
   {hasTrack&&<div className="timeline-selection-tools" role="group" aria-label="选区与循环">
    <button type="button" aria-pressed={!selectionMode} disabled={timelineDisabled} title="拖动图表定位游标" onClick={()=>setSelectionMode(false)}>定位</button>
    <button type="button" aria-pressed={selectionMode} disabled={timelineDisabled} title={file.temporary?'拖动图表建立选区，也可用 Shift＋拖动':'拖动波形并松开，试听选区一次'} onClick={()=>setSelectionMode(true)}>选区</button>
    {(!file.selectionReference||!file.selection)&&<span className="timeline-selection-range" aria-label="选区范围">{file.selection?selectionTimeLabel(file.selection,file.sampleRate,offset):'无选区'}</span>}
    {!file.temporary&&<>
     <button type="button" disabled={timelineDisabled||recording||!file.selection||Boolean(file.selectionPreview)} onClick={()=>run('playback.setSelectionReference',{playbackId:file.id})}>设为参照</button>
     {file.selectionReference&&<button className="selection-compare" type="button" aria-keyshortcuts="]" disabled={timelineDisabled||recording||!file.selection} title={'参照 '+selectionTimeLabel(file.selectionReference,file.sampleRate,offset)} onClick={()=>run('playback.switchSelectionPreview',{playbackId:file.id})}>切换回听 <kbd>]</kbd></button>}
    </>}
    <button type="button" className="loop-button" aria-pressed={file.loop} disabled={timelineDisabled||!file.selection} onClick={()=>file.selection&&run('playback.selection',{playbackId:file.id,...file.selection,loop:!file.loop})}>循环</button>
    <button type="button" disabled={timelineDisabled||!file.selection} title="清除选区（Ctrl+D）" onClick={()=>run('playback.clearSelection',{playbackId:file.id})}>清除选区</button>
   </div>}
  </div>
  {hasTrack&&!file.temporary&&(file.selectionReference||file.selectionPreview)&&<div className="selection-comparison" role="group" aria-label="片段对比">
   {file.selectionReference&&<span className="selection-comparison-chip" data-playing={file.selectionPreview==='reference'}>
    <b>参照</b><span>{selectionTimeLabel(file.selectionReference,file.sampleRate,offset)}</span>
   </span>}
   {file.selection&&<span className="selection-comparison-chip" data-playing={file.selectionPreview==='selection'}>
    <b>当前选区</b><span>{selectionTimeLabel(file.selection,file.sampleRate,offset)}</span>
   </span>}
   <span className="selection-comparison-state" role="status">{file.selectionPreview==='reference'?'正在回听参照':file.selectionPreview==='selection'?'正在回听选区':file.selection?'参照已固定':'划出新选区后可对比'}</span>
  </div>}
  {hasTrack&&<div className="timeline-tag-scroll">
   <div ref={track} className="timeline-tag-overview" aria-label="时间轴">
    <div className="timeline-overview-controls">
     <OverviewRuler file={file} disabled={timelineDisabled} seek={seek}>
     {ticks.map(({seconds,left})=><span key={left} className="timeline-tag-tick" data-edge={left===0?'start':left===100?'end':undefined} style={{left:`${left}%`}}>{rulerLabel(seconds)}</span>)}
     </OverviewRuler>
     <OverviewWindow file={file} disabled={timelineDisabled} change={changeWindow}/>
    </div>
    <div id="timeline-marker-lanes" className="timeline-tag-lanes" data-expanded={lanesExpanded||Boolean(draft)} style={{height:placements.length?laneHeight*(placements.reduce((last,item)=>Math.max(last,item.lane),0)+1):16}}>
     {file.selection&&<i className="timeline-overview-selection" aria-hidden="true" style={{left:`${Number(file.selection.startFrame)*100/frames}%`,width:`${(Number(file.selection.endFrame)-Number(file.selection.startFrame))*100/frames}%`}}/>}
     {ticks.map(({left})=><i className="timeline-tag-gridline" key={left} style={{left:`${left}%`}}/>)}
     {placements.map(({tag,start,end,left,lane})=>{
      const looping=tag.endFrame!==null
      const loopingNow=looping&&file.loop&&file.selection?.startFrame===tag.startFrame&&file.selection.endFrame===tag.endFrame
      const title=`${tag.label}${tag.comment?' · '+tag.comment:''} (${markerSeconds(tag.startFrame)}${tag.endFrame?' – '+markerSeconds(tag.endFrame):''} s)`
      const playLabel=looping?'循环试听':'从此处播放'
      return <div className={looping?'range-tag':'point-tag'} key={tag.id} data-overflow-lane={lane>0} style={{top:lane*laneHeight}}>
       <i className="timeline-tag-anchor" aria-hidden="true" style={{left:start}}/>
       {looping&&<i className="timeline-tag-range" aria-hidden="true" style={{left:start,width:end-start}}/>}
       <div className="timeline-tag-card" style={{left,width:Math.min(cardWidth,trackWidth)}} data-editing={draft?.marker.id===tag.id}
        onContextMenu={event=>{
         if(!editable||locked)return
         const anchor=event.currentTarget.querySelector<HTMLButtonElement>('.timeline-tag-text')
         if(!anchor)return
         event.preventDefault();event.stopPropagation()
         setMenu({markerId:tag.id,anchor,point:{left:event.clientX,top:event.clientY}})
        }} onKeyDown={event=>{
         if(!editable||locked||!(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'))return
         const anchor=event.currentTarget.querySelector<HTMLButtonElement>('.timeline-tag-text')
         if(!anchor)return
         event.preventDefault();event.stopPropagation()
         const rect=event.currentTarget.getBoundingClientRect()
         setMenu({markerId:tag.id,anchor,point:{left:rect.left,top:rect.bottom}})
        }}>
        <button type="button" className="timeline-tag-navigate" aria-label={playLabel+'：'+tag.label} aria-pressed={looping?loopingNow:undefined} title={playLabel+' · '+title} disabled={locked} onClick={()=>{
         onNavigate()
         if(looping)void action('markers.loop',{markerId:tag.id},'正在循环试听 · '+tag.label)
         else void action('markers.jump',{markerId:tag.id,play:true},'正在播放 · '+tag.label)
        }}>{looping?'↻':<TransportIcon kind="play"/>}</button>
        {editable?<button type="button" className="timeline-tag-text" aria-label={'编辑标记：'+tag.label} aria-keyshortcuts="Shift+F10 ContextMenu" aria-expanded={draft?.marker.id===tag.id} title={title+' · 右键编辑或删除'} disabled={locked} onClick={event=>edit(tag,event.currentTarget)}><strong>{tag.label}</strong>{tag.comment&&<span>{tag.comment}</span>}</button>:<div className="timeline-tag-text" title={title}><strong>{tag.label}</strong>{tag.comment&&<span>{tag.comment}</span>}</div>}
       </div>
      </div>
     })}
    </div>
   </div>
  </div>}
  {editable&&!locked&&menu&&menuMarker&&<ActionMenuPopup label={'标记操作：'+menuMarker.label} point={menu.point} anchor={menu.anchor} close={closeMenu} items={[
   {label:'编辑文字',onSelect:()=>edit(menuMarker,menu.anchor)},
   {label:'删除标记',danger:true,onSelect:()=>void remove(menuMarker)},
  ]}/>}
  {editable&&draft&&<form key={draft.marker.id} className="timeline-tag-editor" aria-label="编辑时间轴标记" onSubmit={event=>{event.preventDefault();void save()}} onKeyDown={event=>{if(event.key==='Escape'&&!locked){event.stopPropagation();setStatus('');closeEditor()}}}>
   <fieldset disabled={locked}>
    <label>名称<input ref={editorName} maxLength={80} required value={draft.marker.label} onChange={event=>setDraft({...draft,marker:{...draft.marker,label:event.target.value}})}/></label>
    <label>{draft.marker.endFrame===null?'时间 (s)':'起点 (s)'}<input name="start" inputMode="decimal" maxLength={24} required value={draft.start} onChange={event=>setDraft({...draft,start:event.target.value})}/></label>
    {draft.marker.endFrame!==null&&<label>终点 (s)<input name="end" inputMode="decimal" maxLength={24} required value={draft.end} onChange={event=>setDraft({...draft,end:event.target.value})}/></label>}
    <label className="timeline-tag-comment">备注<textarea rows={2} maxLength={500} value={draft.marker.comment} onChange={event=>setDraft({...draft,marker:{...draft.marker,comment:event.target.value}})}/></label>
    <button type="submit" disabled={!draft.marker.label.trim()}>保存标记</button>
    <button type="button" onClick={()=>{setStatus('');closeEditor()}}>取消</button>
   </fieldset>
  </form>}
 </section>
}
