import {useCallback,useEffect,useId,useRef,useState} from 'react'
import {createPortal} from 'react-dom'

export type MenuAction={label:string;disabled?:boolean;danger?:boolean;attributes?:Record<string,string>;onSelect:()=>void}
type MenuPoint={left:number;top:number}

/** One keyboard-accessible action surface, outside clipped instrument/side panels. */
export function ActionMenu({label,items,className='',text='⋯'}:{label:string;items:MenuAction[];className?:string;text?:string}){
 const [point,setPoint]=useState<MenuPoint|null>(null)
 const trigger=useRef<HTMLButtonElement>(null),id=useId()
 const close=useCallback((restore=false)=>{setPoint(null);if(restore&&trigger.current?.isConnected)trigger.current.focus()},[])
 const open=()=>{const rect=trigger.current!.getBoundingClientRect();setPoint({left:rect.right-210,top:rect.bottom+4})}
 return <><button type="button" ref={trigger} className={'action-menu-trigger '+className} aria-label={label} aria-haspopup="menu" aria-controls={point?id:undefined} aria-expanded={Boolean(point)} onClick={()=>point?close(true):open()} onKeyDown={e=>{e.stopPropagation();if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();open()}}}>{text}</button>
 {point&&<ActionMenuPopup id={id} label={label} items={items} point={point} anchor={trigger.current} close={close}/>}
 </>
}

export function ActionMenuPopup({id,label,items,point,anchor,close}:{id?:string;label:string;items:MenuAction[];point:MenuPoint;anchor:HTMLElement|null;close:(restore?:boolean)=>void}){
 const disabledState=items.map(item=>item.disabled?'1':'0').join('')
 const menu=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  const el=menu.current
  if(el){
   const rect=el.getBoundingClientRect()
   el.style.left=Math.max(4,Math.min(point.left,innerWidth-rect.width-4))+'px'
   el.style.top=Math.max(4,Math.min(point.top,innerHeight-rect.height-4))+'px'
   if(!el.contains(document.activeElement)||(document.activeElement as HTMLButtonElement).disabled)(el.querySelector<HTMLButtonElement>('button:not(:disabled)')||el).focus()
  }
  const outside=(e:PointerEvent)=>{if(!menu.current?.contains(e.target as Node)&&!anchor?.contains(e.target as Node))close()}
  const dismiss=()=>close(true)
  document.addEventListener('pointerdown',outside);window.addEventListener('resize',dismiss);window.addEventListener('blur',dismiss)
  return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',dismiss);window.removeEventListener('blur',dismiss)}
 },[point,anchor,close,disabledState])
 return createPortal(<div id={id} ref={menu} tabIndex={-1} className="action-menu" role="menu" aria-label={label} style={point} onKeyDown={e=>{
  e.stopPropagation()
  if(e.key==='Escape'){e.preventDefault();close(true)}
  if(e.key==='Tab'){close(true)}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const buttons=Array.from(menu.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')),index=buttons.indexOf(document.activeElement as HTMLButtonElement);buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus()}
 }}>
  {items.map((item,index)=><button key={index} type="button" role="menuitem" className={item.danger?'danger-action':undefined} disabled={item.disabled} {...item.attributes} onClick={()=>{close(true);item.onSelect()}}>{item.label}</button>)}
 </div>,document.body)
}
