import {useCallback,useEffect,useRef,type KeyboardEvent,type PointerEvent,type ReactNode} from 'react'
import type {PlaybackView} from '../shared'
import {markerTimeLabel} from '../markerShortcuts'
import {useSnapshotSelector} from './snapshotStore'
import {panRange,wheelPixels} from './zoom'

function clampFrame(frame:bigint,max:bigint):bigint {
 return frame<0n?0n:frame>max?max:frame
}

function frameAtPointer(event:PointerEvent<HTMLElement>,total:bigint):bigint {
 const rect=event.currentTarget.getBoundingClientRect()
 const ratio=Math.min(1,Math.max(0,(event.clientX-rect.left)/Math.max(1,rect.width)))
 return BigInt(Math.round(ratio*Number(total)))
}

function timelineKey(event:KeyboardEvent<HTMLElement>,value:bigint,max:bigint,step:bigint,page:bigint,change:(frame:bigint)=>void){
 if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return
 let next:bigint
 switch(event.key){
  case 'Home':next=0n;break
  case 'End':next=max;break
  case 'ArrowLeft':case 'ArrowDown':next=value-step;break
  case 'ArrowRight':case 'ArrowUp':next=value+step;break
  case 'PageUp':next=value-page;break
  case 'PageDown':next=value+page;break
  default:return
 }
 event.preventDefault()
 event.stopPropagation()
 change(clampFrame(next,max))
}

type OverviewProps={file:PlaybackView;disabled:boolean;seek:(frame:string)=>void;children:ReactNode}
export function OverviewRuler({file,disabled,seek,children}:OverviewProps){
 const total=BigInt(file.totalFrames)
 const position=useSnapshotSelector(snapshot=>snapshot?.sourceKind==='file'&&snapshot.sourceId===file.id&&snapshot.playback?.generation===file.generation?(snapshot.fileView?.cursorFrame??snapshot.positionFrame):file.positionFrame)
 const positionFrame=clampFrame(BigInt(position),total)
 const second=BigInt(file.sampleRate)
 const time=(frame:bigint)=>Number(frame)/file.sampleRate+(file.timeOffsetSeconds??0)
 return <div className="timeline-tag-ruler" role="slider" aria-label="全局播放位置" aria-disabled={disabled} tabIndex={disabled?-1:0}
  aria-valuemin={time(0n)} aria-valuemax={time(total)} aria-valuenow={time(positionFrame)} aria-valuetext={markerTimeLabel(String(time(positionFrame)),1)}
  title="点击定位 · 方向键微移 · Home / End 到首尾"
  onPointerDown={event=>{if(!disabled&&event.isPrimary&&event.button===0){event.currentTarget.focus();seek(frameAtPointer(event,total).toString())}}}
  onKeyDown={event=>{if(!disabled)timelineKey(event,positionFrame,total,second,second*10n,frame=>seek(frame.toString()))}}>
  {children}
  <i className="timeline-overview-position" aria-hidden="true" style={{left:`${Number(positionFrame)*100/Number(total)}%`}}/>
 </div>
}

type WindowProps={file:PlaybackView;disabled:boolean;change:(payload:{playbackId:string;startFrame:string;endFrame:string;pixelWidth:number})=>void}
export function OverviewWindow({file,disabled,change}:WindowProps){
 const track=useRef<HTMLDivElement>(null)
 const drag=useRef<{pointer:number;offset:bigint;last:bigint}|null>(null)
 const total=BigInt(file.totalFrames),start=BigInt(file.startFrame),end=BigInt(file.endFrame),span=end-start,max=total-span
 const available=!disabled&&span>0n&&max>0n
 const percent=(frame:bigint)=>`${Number(frame)*100/Number(total)}%`
 const second=BigInt(file.sampleRate)
 const time=(frame:bigint)=>Number(frame)/file.sampleRate+(file.timeOffsetSeconds??0)
 const changeStart=useCallback((frame:bigint,element:HTMLElement)=>change({playbackId:file.id,startFrame:frame.toString(),endFrame:(frame+span).toString(),pixelWidth:Math.min(2400,Math.max(1,element.clientWidth))}),[change,file.id,span])
 useEffect(()=>{
  const element=track.current
  if(!element||!available)return
  // Wheel events can arrive several times before React renders the window draft.
  let pending=start
  const wheel=(event:WheelEvent)=>{
   if(drag.current||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return
   const delta=wheelPixels(event.deltaX||event.deltaY,event.deltaMode)
   if(!delta)return
   event.preventDefault()
   const next=BigInt(panRange(pending,pending+span,total,delta/500).start)
   if(next!==pending){pending=next;changeStart(next,element)}
  }
  element.addEventListener('wheel',wheel,{passive:false})
  return()=>element.removeEventListener('wheel',wheel)
 },[available,start,span,total,changeStart])
 const move=(event:PointerEvent<HTMLElement>)=>{
  const current=drag.current
  if(!available||!current||current.pointer!==event.pointerId)return
  const next=clampFrame(frameAtPointer(event,total)-current.offset,max)
  if(next===current.last)return
  current.last=next
  changeStart(next,event.currentTarget)
 }
 return <div ref={track} className="timeline-window-slider" role="scrollbar" aria-label="水平滚动时间轴" aria-controls="workbench-instruments" aria-orientation="horizontal"
  aria-disabled={!available} tabIndex={available?0:-1} aria-valuemin={time(0n)} aria-valuemax={time(max>0n?max:0n)} aria-valuenow={time(start)}
  aria-valuetext={`${markerTimeLabel(String(time(start)),1)} 至 ${markerTimeLabel(String(time(end)),1)}`}
  title="拖动滑块或滚动鼠标滚轮平移图表时间窗 · 方向键移动 · Home / End 到首尾"
  onPointerDown={event=>{
   if(!available||!event.isPrimary||event.button!==0)return
   const element=event.currentTarget
   element.focus();element.setPointerCapture(event.pointerId)
   const onThumb=(event.target as HTMLElement).closest('.timeline-window-thumb')
   drag.current={pointer:event.pointerId,offset:onThumb?frameAtPointer(event,total)-start:span/2n,last:start}
   move(event)
  }}
  onPointerMove={move} onPointerUp={move} onLostPointerCapture={()=>{drag.current=null}}
  onKeyDown={event=>{if(available)timelineKey(event,start,max,second,span,frame=>{if(frame!==start)changeStart(frame,event.currentTarget)})}}>
  <i className="timeline-window-range" aria-hidden="true" style={{left:percent(start),width:percent(span)}}/>
  <i className="timeline-window-thumb" aria-hidden="true" style={{'--window-start':percent(start),'--window-width':percent(span)} as React.CSSProperties}/>
 </div>
}
