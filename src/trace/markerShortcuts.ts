export type MarkerShortcutAction = 'point'|'loop'
export type MarkerShortcuts = Record<MarkerShortcutAction,string> & {global:boolean}
export type MarkerShortcutResult = {sequence:number; playbackId:string|null; success:boolean; message:string}
export const markerShortcutActions = ['point','loop'] as const
export const defaultMarkerShortcuts:MarkerShortcuts = {point:'M',loop:'Shift+M',global:false}
export const suggestedGlobalMarkerShortcuts:MarkerShortcuts = {point:'Ctrl+Alt+M',loop:'Ctrl+Alt+Shift+M',global:true}

const modifiers = ['Ctrl','Alt','Shift'] as const
export function normalizeMarkerShortcut(value:unknown):string {
 if(typeof value!=='string'||value.length>60)throw Error('INVALID_MARKER_SHORTCUT')
 const parts=value.split('+').map(part=>part.trim().toUpperCase())
 const key=parts.pop()!
 if(!/^(?:[A-Z0-9]|F(?:[1-9]|1[0-2]))$/.test(key))throw Error('INVALID_MARKER_SHORTCUT')
 const normalized=modifiers.filter(modifier=>parts.includes(modifier.toUpperCase())||(modifier==='Ctrl'&&parts.includes('CONTROL')))
 if(normalized.length!==parts.length)throw Error('INVALID_MARKER_SHORTCUT')
 const shortcut=[...normalized,key].join('+')
 if(['R','Shift+R','Ctrl+D','Ctrl+Shift+D'].includes(shortcut))throw Error('MARKER_SHORTCUT_TRACE_RESERVED')
 return shortcut
}

export function canRegisterGlobalMarkerShortcut(shortcut:string):boolean {
 return /(?:^|\+)(?:Ctrl|Alt)\+/.test(shortcut)||/(?:^|\+)F(?:[1-9]|1[0-2])$/.test(shortcut)
}

export function validateMarkerShortcuts(value:unknown):MarkerShortcuts {
 if(!value||typeof value!=='object'||Object.keys(value).sort().join(',')!=='global,loop,point')throw Error('INVALID_MARKER_SHORTCUT')
 const config=value as MarkerShortcuts
 if(typeof config.global!=='boolean')throw Error('INVALID_MARKER_SHORTCUT')
 const point=normalizeMarkerShortcut(config.point),loop=normalizeMarkerShortcut(config.loop)
 if(point===loop)throw Error('MARKER_SHORTCUT_DUPLICATE')
 if(config.global&&![point,loop].every(canRegisterGlobalMarkerShortcut))throw Error('MARKER_SHORTCUT_NEEDS_MODIFIER')
 return {point,loop,global:config.global}
}

export function markerTimeLabel(frame:string,rate:number):string {
 const centis=Math.round(Number(frame)/rate*100)
 return String(Math.floor(centis/6000)).padStart(2,'0')+':'+((centis%6000)/100).toFixed(2).padStart(5,'0')
}
