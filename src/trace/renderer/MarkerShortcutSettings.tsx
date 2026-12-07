import {useState} from 'react'
import {canRegisterGlobalMarkerShortcut,defaultMarkerShortcuts,normalizeMarkerShortcut,suggestedGlobalMarkerShortcuts,validateMarkerShortcuts,type MarkerShortcuts} from '../markerShortcuts'
import {userError} from '../userErrors'

export function MarkerShortcutSettings({value,conflict,busy,save}:{value:MarkerShortcuts;conflict?:string|null;busy:boolean;save:(value:MarkerShortcuts)=>Promise<unknown>}){
 const [draft,setDraft]=useState(value)
 const [message,setMessage]=useState('')
 const [pending,setPending]=useState(false)
 const change=(next:MarkerShortcuts)=>{setDraft(next);setMessage('')}
 const setGlobal=(global:boolean)=>{
  const key=(action:'point'|'loop')=>{
   if(!global)return draft[action]
   try{if(canRegisterGlobalMarkerShortcut(normalizeMarkerShortcut(draft[action])))return draft[action]}catch{}
   return suggestedGlobalMarkerShortcuts[action]
  }
  change({global,point:key('point'),loop:key('loop')})
 }
 const apply=async()=>{
  setPending(true)
  try{
   const config=validateMarkerShortcuts(draft)
   await save(config)
   setDraft(config)
   setMessage(config.global?'已保存，两个快捷键均已全局注册。':'已保存，仅在 Trace 前台使用。')
  }catch(error){setMessage(userError(error))}
  finally{setPending(false)}
 }
 return <fieldset className="marker-shortcut-settings" disabled={busy||pending}>
  <legend>标记快捷键</legend>
  <label>点标记 <input spellCheck={false} maxLength={60} value={draft.point} onChange={event=>change({...draft,point:event.target.value})}/></label>
  <label>循环标记 <input spellCheck={false} maxLength={60} value={draft.loop} onChange={event=>change({...draft,loop:event.target.value})}/></label>
  <label><input type="checkbox" checked={draft.global} onChange={event=>setGlobal(event.target.checked)}/> 全局快捷键（Trace 在后台也能打标记）</label>
  <small>输入键名或组合，例如 F8 或 Ctrl+Alt+M。循环标记需要已有选区。</small>
  <div><button type="button" onClick={()=>void apply()}>保存快捷键</button><button type="button" onClick={()=>change(defaultMarkerShortcuts)}>恢复默认</button></div>
  <small role="status">{message||(conflict?userError(conflict)+' 当前仅在 Trace 前台使用。':value.global?'全局快捷键已注册。':'快捷键仅在 Trace 前台使用。')}</small>
 </fieldset>
}
