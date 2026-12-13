import {useCallback,useEffect,useState} from 'react'

function usePreference(key:string,fallback:boolean){
 const [value,setValue]=useState(()=>{
  try{
   const saved=localStorage.getItem(key)
   return saved===null?fallback:saved==='true'
  }catch{return fallback}
 })
 useEffect(()=>{
  try{localStorage.setItem(key,String(value))}catch{/* Keep the in-memory value. */}
 },[value,key])
 return [value,setValue] as const
}

// Only explicit rail preferences survive a restart. A temporary view never
// replaces them, even while crossing the desktop/drawer width breakpoint.
export function useSidebars(){
 const [collapsed,setCollapsed]=usePreference('trace.nav.collapsed',false)
 const [pinned,setPinned]=usePreference('trace.library.pinned',true)
 const [media]=useState(()=>window.matchMedia('(max-width:1259px)'))
 const [narrow,setNarrow]=useState(media.matches)
 const [focusMode,setFocusMode]=useState(false)
 const [peek,setPeek]=useState(false)
 useEffect(()=>{
  const resize=()=>setNarrow(media.matches)
  media.addEventListener('change',resize)
  return ()=>media.removeEventListener('change',resize)
 },[media])
 const docked=pinned&&!narrow&&!focusMode
 const drawer=peek&&!docked
 const libraryOpen=docked||drawer
 useEffect(()=>{if(docked)setPeek(false)},[docked])
 const setLibraryOpen=useCallback((open:boolean)=>{
  if(narrow||focusMode||peek)setPeek(open)
  else setPinned(open)
 },[narrow,focusMode,peek])
 const toggleLibrary=useCallback(()=>setLibraryOpen(!libraryOpen),[libraryOpen,setLibraryOpen])
 const toggleFocus=useCallback(()=>{
  setPeek(false)
  setFocusMode(active=>!active)
 },[])
 const pinLibrary=()=>{
  setPeek(false)
  setPinned(true)
  setFocusMode(false)
 }
 useEffect(()=>{
  const shortcut=(event:KeyboardEvent)=>{
   if(event.defaultPrevented||event.isComposing||!event.ctrlKey||event.metaKey||event.altKey||event.code!=='Backslash')return
   if(document.querySelector('[role="dialog"]:not(.library-panel),[role="menu"]'))return
   event.preventDefault()
   if(event.repeat)return
   if(event.shiftKey)toggleFocus()
   else toggleLibrary()
  }
  window.addEventListener('keydown',shortcut)
  return ()=>window.removeEventListener('keydown',shortcut)
 },[toggleFocus,toggleLibrary])
 return {collapsed,setCollapsed,narrow,drawer,focusMode,libraryOpen,setLibraryOpen,
  toggleLibrary,toggleFocus,pinLibrary,peekLibrary:()=>setPeek(true)}
}
