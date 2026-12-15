import {useLayoutEffect,useRef,useState} from 'react'

const storageKey='trace.library.width'
const min=312
function limits(){
 const max=Math.min(480,window.innerWidth-940)
 return {max,normal:Math.max(min,Math.min(360,Math.round(window.innerWidth*.2)))}
}

export function LibraryDivider(){
 const ref=useRef<HTMLDivElement>(null)
 const drag=useRef<{x:number,width:number,last:number}|null>(null)
 const [{normal,max},setLimits]=useState(limits)
 const [preferred,setPreferred]=useState(()=>{
  try{return Number(localStorage.getItem(storageKey))||0}catch{return 0}
 })
 const clamp=(value:number)=>Math.max(min,Math.min(max,Math.round(value)))
 const width=clamp(preferred||normal)
 useLayoutEffect(()=>{
  const resize=()=>setLimits(limits())
  window.addEventListener('resize',resize)
  return ()=>window.removeEventListener('resize',resize)
 },[])
 useLayoutEffect(()=>{
  const panel=ref.current!.parentElement!
  panel.style.setProperty('--library-width',width+'px')
  return ()=>{panel.style.removeProperty('--library-width')}
 },[width])
 function save(value:number){
  setPreferred(value)
  try{localStorage.setItem(storageKey,String(value))}catch{/* session only */}
 }
 return <div ref={ref} role="separator" aria-orientation="vertical" tabIndex={0}
  className="library-divider" aria-label="音频列表宽度" aria-valuenow={width} aria-valuemin={min} aria-valuemax={max}
  title="拖动调整宽度 · 方向键微调 · 双击恢复默认" onDoubleClick={()=>save(0)}
  onKeyDown={e=>{
   const step=e.shiftKey?32:8
   const value=({ArrowLeft:width+step,ArrowRight:width-step,Home:min,End:max,Enter:0} as Record<string,number>)[e.key]
   if(value===undefined)return
   e.preventDefault();e.stopPropagation();save(value===0?0:clamp(value))
  }}
  onPointerDown={e=>{
   if(e.button!==0||!e.isPrimary)return
   drag.current={x:e.clientX,width,last:width}
   e.currentTarget.setPointerCapture(e.pointerId)
  }}
  onPointerMove={e=>{
   const start=drag.current
   if(start&&e.currentTarget.hasPointerCapture(e.pointerId)){
    start.last=clamp(start.width+start.x-e.clientX)
    setPreferred(start.last)
   }
  }}
  onPointerUp={e=>{
   const start=drag.current
   if(!start||!e.currentTarget.hasPointerCapture(e.pointerId))return
   drag.current=null
   save(clamp(start.width+start.x-e.clientX))
  }}
  onPointerCancel={()=>{if(drag.current)setPreferred(drag.current.width);drag.current=null}}
  onLostPointerCapture={()=>{const start=drag.current;drag.current=null;if(start)save(start.last)}}
 />
}
