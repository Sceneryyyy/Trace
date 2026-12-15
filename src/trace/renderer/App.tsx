import {LibraryDivider} from './LibraryDivider'
import {useSidebars} from './useSidebars'
import {factoryLayouts,loadWorkspacePreset} from '../workspace'
import {AnalysisFeedback} from './WorkbenchFeedback'
import './frontend.css'
import {SpectrogramSettingsForm} from './SpectrogramPanel'
import {defaultSpectrogramSettings} from '../spectrogramProtocol'
import {AnalysisSettings} from './AnalysisInstruments'
import {defaultInstrumentSettings,type InstrumentSettings} from '../instrumentTypes'
import {OperationNotice,useOperationNotice} from './OperationNotice'
import {RecordingLibrary,preferredSource} from './RecordingLibrary'
import {LibraryPlayback} from './libraryPlayback'
import {panRange} from './zoom'
import {HistoryPresentation} from './historyPresentation'
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {TimelinePreviewProvider} from './Timeline'
import {LiveTags,TimelineTags} from './TimelineTags'
import {InstrumentWorkspace,WorkspaceToolbar,useWorkspace} from './InstrumentWorkspace'
import {TransportIcon} from './FileControls'
import {ExportDialog} from './ExportPanel'
import {RecordSettingsForm} from './RecordSettingsForm'
import {recordingLabel} from '../recordSettings'
import {defaultDisplaySettings} from '../displaySettings'
import {defaultLiveCacheSeconds} from '../replaySaveTypes'
import {defaultTargetSettings} from '../targetSettings'
import {ReportPanel,type ReportSection} from './ReportPanel'
import {CaptureAnalysisPanel} from './CapturePanel'
import {ReferencePanel} from './ReferencePanel'
import {DisplaySettingsForm,type SettingsSection} from './DisplaySettingsForm'
import {applyTheme} from './themeRuntime'
import {defaultThemeId} from '../instrumentThemes'
import {BrandLockup} from './BrandLockup'
import {publishSnapshot} from './snapshotStore'
import {useChromeFlags,type RecordWindow,type ViewInputs,type WindowDraft} from './viewModel'
import {ContinuityBar,LevelsInstrument,LoudnessInstrument,SelectionStatsRow,SoundFieldInstrument,SpectrumInstrument,TargetStripContainer,TimelineInstrument,TransportElapsed,WorkbenchSourceBar,WorkspaceFrame} from './LiveInstruments'
import {userError} from '../userErrors'
import type {ExportDescription,ExportSource} from '../exportTypes'
import type {Command,Device,MeterSnapshot,TraceState,RecordSettings} from '../shared'

const initial: TraceState = { revision: 0, active: false, deviceId: '', windowSeconds: 30, error: null }
function Icon({ name }: { name: 'stop' | 'play' | 'reset' }): React.JSX.Element {
  return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
    {name === 'stop' ? <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" /> :
      name === 'play' ? <path d="M7 4L20 12L7 20Z" fill="currentColor" /> :
        <><path d="M5 9A8 8 0 1 1 4 14M5 9V3M5 9H11" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></>}
  </svg>
}
function keepTabInScope(event:React.KeyboardEvent<HTMLElement>) {
  if(event.defaultPrevented||event.key!=='Tab')return
  const controls=Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button,input,select,textarea,summary,a[href],[tabindex]'))
    .filter(node=>node.tabIndex>=0&&!node.matches(':disabled')&&!node.closest('[inert]')&&node.checkVisibility({visibilityProperty:true}))
  const first=controls[0],last=controls.at(-1)
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus()}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus()}
}
export default function App(): React.JSX.Element {
  const [state, setState] = useState<TraceState>(initial)
  const current = useRef(initial)
  const {notice,trackExport,trackSavedRecord,dismiss:dismissNotice}=useOperationNotice(state)
  const [dismissedRecovery,setDismissedRecovery]=useState(false)
  const {collapsed,setCollapsed,narrow,drawer,focusMode,libraryOpen,setLibraryOpen,toggleLibrary,toggleFocus,pinLibrary,peekLibrary}=useSidebars()
  const [libraryAttention,setLibraryAttention]=useState(0),[libraryPending,setLibraryPending]=useState(false),[libraryError,setLibraryError]=useState(''),[copied,setCopied]=useState(false)
  const [browsingFiles,setBrowsingFiles]=useState(false)
  const hasLocalAudio=Boolean(state.playback&&!state.playback.temporary)
  const fileLanding=browsingFiles&&!hasLocalAudio
  const libraryPlayback=useRef<LibraryPlayback|null>(null),libraryPanel=useRef<HTMLElement|null>(null)
  const showLibrary=useCallback((attention=false)=>{
    const source=current.current.playback
    if(!source||source.temporary)setBrowsingFiles(true)
    if(attention)setLibraryAttention(n=>n+1)
    setLibraryOpen(true)
  },[setLibraryOpen])
  useEffect(()=>{if(hasLocalAudio)setBrowsingFiles(false)},[hasLocalAudio])
  const drawerReturnFocus=useRef<HTMLElement|null>(null)
  const drawerWasOpen=useRef(false)
  useEffect(()=>{
    const remember=(event:FocusEvent)=>{
      const target=event.target
      if(!drawerWasOpen.current&&target instanceof HTMLElement&&!libraryPanel.current?.contains(target))drawerReturnFocus.current=target
    }
    window.addEventListener('focusin',remember)
    return()=>window.removeEventListener('focusin',remember)
  },[])
  useLayoutEffect(()=>{
    if(drawer){
      if(!drawerWasOpen.current){
        const target=document.activeElement
        drawerReturnFocus.current=target instanceof HTMLElement&&target!==document.body&&!libraryPanel.current?.contains(target)?target:drawerReturnFocus.current
      }
      drawerWasOpen.current=true
      return
    }
    if(!drawerWasOpen.current)return
    drawerWasOpen.current=false
    const target=drawerReturnFocus.current
    drawerReturnFocus.current=null
    if(document.activeElement!==document.body&&!libraryPanel.current?.contains(document.activeElement))return
    const fallback=document.querySelector<HTMLElement>('.library-toggle')
    ;(target?.isConnected&&target.checkVisibility()&&!target.closest('[inert]')?target:fallback)?.focus({preventScroll:true})
  },[drawer])
  const [devices, setDevices] = useState<Device[]>([])
  const [presentation]=useState(()=>new HistoryPresentation())
  const [busy, setBusy] = useState(false),busyRef=useRef(false)
  const [message, setMessage] = useState('')
  const [displayDraft,setDisplayDraft]=useState<{gain?:number;seconds?:number}>({})
  const [windowDraft,setWindowDraft]=useState<WindowDraft|null>(null)
  const gain=displayDraft.gain??state.displaySettings?.waveGain??4,seconds=displayDraft.seconds??state.windowSeconds
  const [selectionMode,setSelectionMode]=useState(false)
  const refreshingLibrary=useRef(false)
  type Dialog='device'|'settings'|'export'|'capture'
  const [modal,updateModal]=useState<Dialog|null>(null)
  const modalTrigger=useRef<HTMLElement|null>(null)
  const modalWasOpen=useRef(false)
  const setModal=useCallback((next:Dialog|null)=>{
    const target=document.activeElement
    if(next&&target instanceof HTMLElement&&target!==document.body&&!target.closest('.trace-modal'))modalTrigger.current=target
    updateModal(next)
  },[])
  const reportTrigger=useRef<HTMLElement|null>(null)
  const [reportOpen,setReportOpen]=useState(false),[reportVisited,setReportVisited]=useState(false)
  const [reportSection,setReportSection]=useState<ReportSection>('report')
  const [initialSettingsSection,setInitialSettingsSection]=useState<SettingsSection>('display')
  // The display dialog previews themes locally; closing it without applying falls back to the saved theme.
  // Until the first state arrives the startup theme from the URL stays in effect (no default-theme flash).
  useEffect(()=>{if(modal!=='settings'&&state.instrumentTheme)applyTheme(state.instrumentTheme)},[state.instrumentTheme,modal])
  useEffect(()=>{if(drawer&&!modal&&!libraryPanel.current?.contains(document.activeElement))libraryPanel.current?.querySelector<HTMLInputElement>('input')?.focus()},[libraryOpen,drawer,modal])
  const openReports=(section?:ReportSection)=>{
    if(!reportOpen&&document.activeElement instanceof HTMLElement)reportTrigger.current=document.activeElement
    if(section)setReportSection(section)
    if(drawer)setLibraryOpen(false)
    setReportVisited(true);setReportOpen(true)
    requestAnimationFrame(()=>document.getElementById('workbench-report-title')?.focus({preventScroll:true}))
  }
  const closeReports=()=>{
    setReportOpen(false)
    requestAnimationFrame(()=>{
      const source=current.current.playback
      const opener=reportTrigger.current
      reportTrigger.current=null
      const fallback=focusMode?document.querySelector<HTMLElement>('.focus-toggle'):document.getElementById(browsingFiles||source&&!source.temporary?'workbench-file':'workbench-live')
      const target=opener?.isConnected&&opener!==document.body&&opener.checkVisibility()&&!opener.closest('[inert]')?opener:fallback
      target?.focus({preventScroll:true})
    })
  }
  const [exportSource,setExportSource]=useState<ExportSource|null>(null)
  const [exportDescription,setExportDescription]=useState<ExportDescription|null>(null),[exportInfoError,setExportInfoError]=useState('')
  const [draft,setDraft]=useState<RecordSettings>({encoding:'pcm24',sampleRate:'source',namePrefix:'Trace'})
  const [recordWindow,setRecordWindow]=useState<RecordWindow>({mode:'all',start:'0',end:'0'})
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const latest=useRef(new Map<string,{name:Command;payload:Record<string,unknown>}>())
  const draining=useRef(new Set<string>())

  const accept=useCallback((next: TraceState): void => {
    if (next.revision > current.current.revision || (next.revision === current.current.revision && (next.eventSequence||0)>=(current.current.eventSequence||0))) {
      const wasHidden=current.current.windowVisible===false
      current.current = next; presentation.reconcile(next)
      if(next.windowVisible!==false){setState(next);if(wasHidden&&presentation.snapshot)publishSnapshot({...presentation.snapshot})}
    }
  },[presentation])
  useEffect(()=>{
    if(!state.captureOpenedId)return
    setLibraryOpen(false);setReportOpen(false);setModal(state.capturePreview?'capture':null)
    if(state.capturePreview)setBrowsingFiles(true)
  },[state.captureOpenedId])
  const command=useCallback((name: Command, payload: Record<string, unknown> = {},valid?:()=>boolean): Promise<unknown> => {
    if(!valid&&['record.start','record.chooseDirectory','devices.select','file.open','file.close','view.live','live.replay','reference.activate','reference.set','reference.clear','playback.play','playback.previewSelection','playback.switchSelectionPreview','playback.pause','playback.seek','library.remove','imports.remove','imports.relocate','imports.prepare','library.clearCache','imports.clearCache'].includes(name))libraryPlayback.current?.cancel()
    const independent=['markers.list','capture.export','capture.cancel','capture.slice','app.exportDiagnostics','app.feedback','app.rendererFault','app.reloadUI','imports.refresh','imports.cancel','report.get','report.cancel','preferences.retry','library.storage','export.describe','app.diagnostics'].includes(name)
    const execute=async()=>{
      if(valid&&!valid())return
      const foreground=!independent&&!['playback.seek','playback.window','view.inspect','library.refresh','workspace.configure','instrument.configure','spectrogram.configure'].includes(name)
      if(foreground){busyRef.current=true;setBusy(true)}
      try {
        for (let attempt = 0; attempt < 2; attempt++) {
          if(valid&&!valid())return
          const reply = await window.trace.request({ protocolVersion: 1, requestId: crypto.randomUUID(), expectedStateRevision: current.current.revision, command: name, payload })
          accept(reply.state)
          if (!reply.ok) {
            if (reply.error?.code === 'STALE_REQUEST' && attempt === 0) continue
            throw Error(reply.error?.message || '操作未完成')
          }
          if(!independent&&name!=='library.refresh')setMessage('')
          return reply.data
        }
      } catch (error) { if(!independent&&(!valid||valid()))setMessage(String(error)); throw error }
      finally { if(foreground){busyRef.current=false;setBusy(false)} }
    }
    const task=independent?execute():queue.current.catch(()=>undefined).then(execute)
    if(!independent)queue.current = task
    return task
  },[accept])
  if(!libraryPlayback.current)libraryPlayback.current=new LibraryPlayback(()=>current.current,command,setLibraryPending,error=>{setLibraryError(userError(error));setMessage(userError(error))})
  useEffect(()=>()=>libraryPlayback.current?.cancel(),[])
  const openLibrarySource=useCallback((source:ExportSource,play:boolean)=>{setReportOpen(false);setLibraryError('');latest.current.delete('window');latest.current.delete('inspect');latest.current.delete('seek');setWindowDraft(null);presentation.cancel();void libraryPlayback.current!.activate(source,play)},[presentation])
  useEffect(()=>{if(modal==='settings')void command('record.capacity').catch(()=>{})},[modal,state.recordDirectory,state.deviceId,command])
  useEffect(()=>{
    if(modal!=='export'||!exportSource)return
    let active=true;setExportDescription(null);setExportInfoError('')
    const {range,...source}=exportSource;void range
    command('export.describe',source).then(result=>{if(active)setExportDescription(result as ExportDescription)}).catch(error=>{if(active)setExportInfoError(userError(error))})
    return()=>{active=false}
  },[modal,exportSource,command])
  const openExport=useCallback((source:ExportSource)=>{setExportSource({takeId:source.takeId,role:source.role,...(source.regionId?{regionId:source.regionId}:{}),...(source.exportId?{exportId:source.exportId}:{}),...(source.range?{range:source.range}:{})});setModal('export')},[])
  const workspace=useWorkspace(state.workspace,next=>command('workspace.configure',{workspace:next}))
  useEffect(() => {
    const unstate = window.trace.onState(accept)
    const unsnapshot = window.trace.onSnapshot(next => {if(presentation.accept(next,current.current)&&current.current.windowVisible!==false)publishSnapshot(next)})
    command('state.get').then(() => command('devices.list')).then(result => setDevices(result as Device[])).catch(() => {})
    const visible=()=>{if(!document.hidden&&current.current.windowVisible!==false){setState(current.current);if(presentation.snapshot)publishSnapshot({...presentation.snapshot})}}
    document.addEventListener('visibilitychange',visible)
    return () => {document.removeEventListener('visibilitychange',visible); unstate(); unsnapshot(); latest.current.clear(); presentation.cancel() }
  }, [accept,command,presentation])
  useLayoutEffect(()=>{
    if(!modal){
      if(!modalWasOpen.current)return
      modalWasOpen.current=false
      const opener=modalTrigger.current
      modalTrigger.current=null
      const fallback=document.querySelector<HTMLElement>(drawer?'.library-search input':'.header-settings')
      const target=opener?.isConnected&&opener.checkVisibility()&&!opener.closest('[inert]')?opener:fallback
      target?.focus({preventScroll:true})
      return
    }
    modalWasOpen.current=true
    const id=setTimeout(()=>{
      const dialog=document.querySelector('.trace-modal')
      const scope=modal==='settings'?dialog?.querySelector('[role="tabpanel"]:not([hidden])'):dialog
      const selectedTheme=modal==='settings'&&initialSettingsSection==='display'?scope?.querySelector<HTMLElement>('.theme-picker [role="radio"][aria-checked="true"]'):null
      const control=scope&&Array.from(scope.querySelectorAll<HTMLElement>('input:not(:disabled),select:not(:disabled),button:not(:disabled):not([aria-label^="关闭"]):not([tabindex="-1"])')).find(node=>node.checkVisibility())
      const target=selectedTheme||control||dialog?.querySelector<HTMLElement>('button:not(:disabled)')
      target?.focus()
    },0)
    return()=>clearTimeout(id)
  },[modal,initialSettingsSection,drawer])
  const queueLatest=useCallback((key:string,name:Command,payload:Record<string,unknown>):void=>{
    latest.current.set(key,{name,payload})
    if(draining.current.has(key))return
    draining.current.add(key)
    void (async()=>{try{while(latest.current.has(key)){
      const cursorRequest=key==='seek'||key==='inspect'
      if(cursorRequest){await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));if(!latest.current.has(key))break}
      const value=latest.current.get(key)!;latest.current.delete(key)
      let succeeded=true;await command(value.name,value.payload).catch(()=>{succeeded=false})
      // Wait outside the command queue: controls can still stop, record or change sources.
      if(cursorRequest&&succeeded)await presentation.waitFor(current.current.playback)
     }}finally{
      draining.current.delete(key)
      if(key==='gain'||key==='seconds')setDisplayDraft(previous=>{const next={...previous};delete next[key];return next})
      if(key==='window')setWindowDraft(null)
    }})()
  },[command,presentation])
  const changeDisplay=useCallback((key:'gain'|'seconds',value:number):void=>{
    setDisplayDraft(previous=>({...previous,[key]:value}))
    queueLatest(key,key==='gain'?'view.gain':'view.window',key==='gain'?{gain:value}:{seconds:value})
  },[queueLatest])
  const changeWindow=useCallback((payload:Record<string,unknown>):void=>{
    setWindowDraft({id:payload.playbackId as string,startFrame:payload.startFrame as string,endFrame:payload.endFrame as string})
    queueLatest('window','playback.window',payload)
  },[queueLatest])
  const navigateTag=useCallback(()=>{latest.current.delete('window');latest.current.delete('inspect');latest.current.delete('seek');setWindowDraft(null);presentation.cancel()},[presentation])
  const reportRequest=useCallback((name:Command,payload?:Record<string,unknown>)=>{
    if(['report.jump','report.markerJump','markers.jump','markers.loop'].includes(name))navigateTag()
    return command(name,payload)
  },[command,navigateTag])
  const run = useCallback((name: Command, payload?: Record<string, unknown>): void => {
    if(name==='playback.window'&&payload){changeWindow(payload);return}
    if(['reference.activate','file.open','file.close','view.live','record.start','playback.seek','playback.follow'].includes(name)){latest.current.delete('window');setWindowDraft(null)}
    if(['reference.activate','file.open','file.close','view.live','record.start','playback.seek','playback.retryAnalysis','playback.clearSelection','playback.previewSelection','playback.switchSelectionPreview'].includes(name)){latest.current.delete('inspect');latest.current.delete('seek');presentation.cancel()}
     if(name==='view.live')setRecordWindow({mode:'follow',start:'0',end:'0'})
     command(name, payload).catch(() => {})
  },[changeWindow,command,presentation])
  useEffect(()=>{
    const source=current.current.playback
    if(fileLanding&&source?.temporary&&source.outputReady)run('playback.pause',{playbackId:source.id})
  },[fileLanding,state.playback?.outputReady,run])
  useEffect(()=>{
    if(!libraryOpen)return
    const refresh=()=>{if(!current.current.currentRecord&&!refreshingLibrary.current){refreshingLibrary.current=true;void command('library.refresh').catch(()=>{}).finally(()=>{refreshingLibrary.current=false})}}
    // The main process owns the import watcher. Refresh on entry and focus only.
    const onFocus=()=>{void command('imports.refresh').catch(()=>{});refresh()}
    onFocus();const timer=setInterval(refresh,5000);window.addEventListener('focus',onFocus)
    return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus)}
  },[libraryOpen,command])
  async function saveCache(source:{deviceId:string}|{playbackId:string;useSelection:boolean}):Promise<void>{
    latest.current.delete('inspect');latest.current.delete('seek');presentation.cancel()
    try{
      const result=await command('cache.save',source) as {takeId?:string}|null
      if(result?.takeId)trackSavedRecord(result.takeId)
    }catch{}
  }
  const togglePlayback=useCallback(():void=>{
    const s=current.current,f=s.playback
    if(!f||s.currentRecord)return
    run(f.outputReady?'playback.pause':'playback.play',{playbackId:f.id})
  },[run])
  useEffect(()=>{
    const key=(event:KeyboardEvent)=>{
      const target=event.target as HTMLElement
      if(event.defaultPrevented||document.querySelector('[role="dialog"]:not(.library-panel)'))return
      if(event.code!=='Escape'&&(target?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target?.tagName)||Boolean(target?.closest('.library-panel,.instrument-content,.workbench-nav,.workbench-report')&&['BUTTON','SUMMARY'].includes(target.tagName))))return
      const file=fileLanding?null:current.current.playback
      if(busyRef.current&&event.code!=='Escape')return
      if(reportOpen&&event.code!=='Escape'&&event.code!=='KeyR')return
      if(event.ctrlKey&&!event.altKey&&!event.metaKey&&event.code==='KeyD'){
        event.preventDefault();if(file?.selection)run('playback.clearSelection',{playbackId:file.id});return
      }
      if(event.ctrlKey||event.altKey||event.metaKey||event.repeat)return
      if(event.code==='BracketRight'&&!event.shiftKey&&file?.selection&&file.selectionReference&&!current.current.currentRecord&&!(drawer)&&!target?.closest('.library-panel,[role="menu"]')){
        event.preventDefault();run('playback.switchSelectionPreview',{playbackId:file.id});return
      }
      if(event.code==='Space'&&file&&!current.current.currentRecord){
        if(target?.closest('button,summary,a[href],[role="button"],[role="tab"],[role="menuitem"],[role="checkbox"],[role="radio"]'))return
        event.preventDefault();togglePlayback();return
      }
      if(file&&(event.code==='PageUp'||event.code==='PageDown')){
        event.preventDefault();const next=panRange(BigInt(file.startFrame),BigInt(file.endFrame),BigInt(file.totalFrames),event.code==='PageUp'?-1:1)
        changeWindow({playbackId:file.id,startFrame:next.start,endFrame:next.end,pixelWidth:900});return
      }
      if(event.code==='KeyR'&&!current.current.currentRecord&&Boolean(current.current.deviceId)){event.preventDefault();run('record.start')}
      else if(event.code==='Escape'&&current.current.currentRecord){event.preventDefault();run('record.stop')}
      else if(event.code==='Escape'&&reportOpen){event.preventDefault();closeReports();return}
      if(file&&!current.current.currentRecord){
        if(event.code==='Home'||event.code==='End'){event.preventDefault();run('playback.seek',{playbackId:file.id,positionFrame:event.code==='End'?file.totalFrames:'0',resume:false})}
        else if(event.code==='Escape'){event.preventDefault();run('playback.pause',{playbackId:file.id})}
      }
    }
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[run,togglePlayback,changeWindow,reportOpen,fileLanding,libraryOpen,drawer])

  const file=state.playback&&windowDraft?.id===state.playback.id?{...state.playback,startFrame:windowDraft.startFrame,endFrame:windowDraft.endFrame,follow:false}:state.playback
  const markerKeys={shortcuts:state.markerShortcuts,globalActive:state.markerShortcuts?.global&&!state.markerShortcutConflict,shortcutResult:state.markerShortcutResult}
  useEffect(()=>setRecordWindow({mode:'all',start:'0',end:'0'}),[state.currentRecord?.id])
  const selected = devices.find(d => d.id === state.deviceId)
  const viewInputs=useMemo<ViewInputs>(()=>({state,devices,windowDraft,recordWindow,seconds}),[state,devices,windowDraft,recordWindow,seconds])
  const chrome=useChromeFlags(viewInputs)
  const isRecording=Boolean(state.currentRecord)||chrome.recordBusy
  const finalizing=chrome.finalizing
  const format=chrome.format
  const deviceParts=selected?.label.match(/^(.*)\s+\((.*)\)$/)
  const deviceDetails=[deviceParts?.[2],format?`${format.channelCount} 声道 · ${format.encoding==='ieee-float'?'Float':'PCM'} ${format.containerBits}-bit`:null].filter(Boolean).join(' · ')
  const deviceSummary=[selected?.label,deviceDetails].filter(Boolean).join(' · ')
  const recordRate=state.recordSettings?.sampleRate??'source'
  const rateSummary=format?`${format.sampleRate/1000} kHz`+(recordRate!=='source'&&recordRate!==format.sampleRate?` 采集 → ${recordRate/1000} kHz 录音`:''):recordRate==='source'?'采样率跟随来源':`${recordRate/1000} kHz · 来源未就绪`
  const sourceError=chrome.error||null
  const captureError=state.error||(!file?sourceError:null)
  const fileError=file?.error||(file&&!state.error?sourceError:null)
  const operationError=message&&!(libraryOpen&&libraryError)&&!(fileError&&message.includes(fileError))&&!(captureError&&message.includes(captureError))?userError(message):''
  const showFileError=Boolean(!fileLanding&&fileError&&!fileError.startsWith('FILE_SNAPSHOT_FAILED:'))
  const workbenchAlertCount=[captureError,showFileError,operationError,state.preferencesError].filter(Boolean).length
  const workbenchAlertList=useRef<HTMLDivElement|null>(null)
  const alertIndex=useRef(0)
  useEffect(()=>{alertIndex.current=0;workbenchAlertList.current?.scrollTo(0,0)},[captureError,showFileError,fileError,operationError,state.preferencesError])
  const showNextAlert=()=>{
    const list=workbenchAlertList.current
    if(!list?.children.length)return
    alertIndex.current=(alertIndex.current+1)%list.children.length
    const item=list.children[alertIndex.current] as HTMLElement
    list.scrollTop=item.offsetTop
    const target=item.querySelector<HTMLElement>('button:not(:disabled)')
    if(target)target.focus({preventScroll:true})
  }
  const feedbackFile=file&&fileError!==file.error?{...file,error:fileError}:file
  const snapshotFailure=state.error?.startsWith('RECORD_SNAPSHOT_FAILED:')
  const viewName=reportOpen?'report':hasLocalAudio||fileLanding?'file':'live'
  const viewingLabel=file&&!fileLanding?`${file.temporary?'实时缓存':'文件'} · ${file.label}`:'选择一个音频文件以查看测量报告'
  const captureStatus=finalizing?'正在完成录音':isRecording?(state.currentRecord?.phase==='reconnecting'?'REC · 重连中':'REC'):captureError?'采集故障':state.active?'采集中':file?.outputReady?'回听 · 采集暂停':'待机'
  const showLive=()=>{
    libraryPlayback.current?.cancel()
    setBrowsingFiles(false)
    setReportOpen(false)
    if(drawer)setLibraryOpen(false)
    if(hasLocalAudio)run('view.live')
  }
  const showFiles=()=>{
    if(reportOpen&&hasLocalAudio){closeReports();return}
    setReportOpen(false)
    showLibrary()
  }
  const multiRegion=(state.currentRecord?.regionCount||0)>1
  const history=Boolean(file?.temporary)
  const isVisible=useCallback(()=>current.current.windowVisible!==false&&!reportOpen&&!fileLanding,[reportOpen,fileLanding])
  const inspectAt=useCallback((source:MeterSnapshot|null,positionFrame:string,selectionEndFrame?:string,preview=false):void=>{
    if(!source)return
    if(source.sourceKind==='file'){
      if(selectionEndFrame){
        const range={playbackId:source.sourceId,startFrame:positionFrame,endFrame:selectionEndFrame}
        if(preview&&!current.current.currentRecord)run('playback.previewSelection',range)
        else run('playback.selection',{...range,loop:current.current.playback?.loop||false})
      }
      else{latest.current.delete('window');setWindowDraft(null);queueLatest('seek','playback.seek',{playbackId:source.sourceId,positionFrame,resume:false})}
    }else{
      const axis=source.timelineWindow;if(!axis)return
      queueLatest('inspect','view.inspect',{sourceKind:source.sourceKind,sourceId:source.sourceId,epochId:source.epochId,measurementEpoch:source.measurementEpoch,positionFrame,...axis,...(selectionEndFrame?{selectionEndFrame}:{})})
    }
  },[queueLatest,run])
  const targets=state.targetSettings||defaultTargetSettings
  const displaySettings=state.displaySettings||defaultDisplaySettings
  const wholeSummary=file&&!file.temporary&&file.analysisPhase==='ready'?state.analysisJobs?.find(j=>j.id===file.analysisId&&j.phase==='ready')?.summary??null:null
  const spectrogramSettings=state.spectrogramSettings||defaultSpectrogramSettings
  const configureSpectrogram=useCallback((settings:import('../spectrogramProtocol').SpectrogramSettings)=>queueLatest('spectrogramSettings','spectrogram.configure',{settings}),[queueLatest])
  const instrumentSettings=state.instrumentSettings||defaultInstrumentSettings
  const configureInstruments=useCallback((settings:InstrumentSettings)=>queueLatest('instrumentSettings','instrument.configure',{settings}),[queueLatest])
  const openSettings=useCallback((section:SettingsSection)=>{
    setDraft(current.current.recordSettings||{encoding:'pcm24',sampleRate:'source',namePrefix:'Trace'})
    setInitialSettingsSection(section)
    setModal('settings')
  },[])
  const openTargets=useCallback(()=>openSettings('targets'),[openSettings])
  const openFiles=useCallback(()=>showLibrary(),[showLibrary])
  const timelineJob=file?state.analysisJobs?.find(j=>j.id===file.analysisId):undefined
  const contents=useMemo(()=>({
    comparison:<ReferencePanel value={state.reference} settings={instrumentSettings} recording={isRecording} file={file} request={command} choose={openFiles}/>,
    spectrogram:<TimelineInstrument inputs={viewInputs} kind="spectrogram" settings={spectrogramSettings} change={configureSpectrogram} isVisible={isVisible} traces={workspace.value.layout.options.historyTraces} file={file} job={timelineJob} busy={busy} isRecording={isRecording} gain={gain} selectionMode={selectionMode} onSelectionMode={setSelectionMode} target={displaySettings} targets={targets} inspectAt={inspectAt} changeWindow={changeWindow} changeDisplay={changeDisplay} setRecordWindow={setRecordWindow} run={run}/>,
    spectrum:<SpectrumInstrument inputs={viewInputs} settings={instrumentSettings} change={configureInstruments}/>,
    soundfield:<SoundFieldInstrument inputs={viewInputs} settings={instrumentSettings} change={configureInstruments}/>,
    levels:<LevelsInstrument inputs={viewInputs} readout={workspace.value.layout.options.levelReadout}/>,
    waveform:<TimelineInstrument inputs={viewInputs} kind="waveform" settings={spectrogramSettings} change={configureSpectrogram} isVisible={isVisible} traces={workspace.value.layout.options.historyTraces} file={file} job={timelineJob} busy={busy} isRecording={isRecording} gain={gain} selectionMode={selectionMode} onSelectionMode={setSelectionMode} target={displaySettings} targets={targets} inspectAt={inspectAt} changeWindow={changeWindow} changeDisplay={changeDisplay} setRecordWindow={setRecordWindow} run={run}/>,
    history:<TimelineInstrument inputs={viewInputs} kind="history" settings={spectrogramSettings} change={configureSpectrogram} isVisible={isVisible} traces={workspace.value.layout.options.historyTraces} file={file} job={timelineJob} busy={busy} isRecording={isRecording} gain={gain} selectionMode={selectionMode} onSelectionMode={setSelectionMode} target={displaySettings} targets={targets} inspectAt={inspectAt} changeWindow={changeWindow} changeDisplay={changeDisplay} setRecordWindow={setRecordWindow} run={run}/>,
    loudness:<LoudnessInstrument inputs={viewInputs} history={history} file={file} isRecording={isRecording} multiRegion={multiRegion}/>
  }),[viewInputs,state.reference,instrumentSettings,isRecording,file,command,openFiles,spectrogramSettings,configureSpectrogram,isVisible,workspace.value.layout.options.historyTraces,workspace.value.layout.options.levelReadout,timelineJob,busy,gain,selectionMode,displaySettings,targets,inspectAt,changeWindow,changeDisplay,run,history,multiRegion,configureInstruments])
  const settingsContent=useMemo(()=>({
    spectrogram:<SpectrogramSettingsForm value={spectrogramSettings} apply={configureSpectrogram}/>,
    spectrum:<AnalysisSettings kind="spectrum" value={instrumentSettings} apply={configureInstruments}/>,
    soundfield:<AnalysisSettings kind="soundfield" value={instrumentSettings} apply={configureInstruments}/>
  }),[spectrogramSettings,configureSpectrogram,instrumentSettings,configureInstruments])
  const [settingsError,setSettingsError]=useState('')
  useEffect(()=>{if(modal!=='settings')setSettingsError('')},[modal])
  const applySettings:Parameters<typeof DisplaySettingsForm>[0]['apply']=async(value,confirmExitWhileRecording,theme,liveCacheSeconds)=>{
    try{
      if(!isRecording&&JSON.stringify(draft)!==JSON.stringify(state.recordSettings))await command('record.configure',draft)
      await command('view.settings',value)
      await command('view.theme',{theme})
      await command('app.configure',{confirmExitWhileRecording})
      if(liveCacheSeconds!==(state.liveCacheSeconds??defaultLiveCacheSeconds))await command('cache.configure',{seconds:liveCacheSeconds})
      setModal(null)
    }catch(error){
      setSettingsError('部分设置可能已经生效。'+userError(error))
    }
  }

  const recordControl=(
      <div className="transport-buttons" role="group" aria-label="录音控制">
        <button className={'transport-icon record-button '+(isRecording?'is-recording':'')} aria-label={finalizing?'正在完成录音':isRecording?'结束录音':'录音'} aria-pressed={isRecording} aria-busy={finalizing} title={finalizing?'正在完成录音':isRecording?'结束录音（Escape）':'录音（R）'} disabled={busy||(!isRecording&&!state.deviceId)||finalizing} onClick={()=>run(isRecording?'record.stop':'record.start')}><TransportIcon kind={isRecording?'stop':'record'}/> <span>{finalizing?'正在完成':isRecording?'结束录音':'开始录音'}</span></button>
      </div>
  )
  return <main className="trace-app library-layout" onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy'}}} onDrop={e=>{if(!e.dataTransfer.files.length)return;e.preventDefault();const files=Array.from(e.dataTransfer.files);void window.trace.importFiles(files).then(result=>{setMessage(result.errors.map(e=>e.name+'：'+userError(e.message)).join('；'));if(result.accepted.length||result.errors.length)showLibrary()}).catch(error=>setMessage(userError(error)))}}>
    <div className="trace-main" data-collapsed={collapsed} inert={drawer||modal?true:undefined}>
     <nav hidden={focusMode} className="workbench-nav" aria-label="工作台内容">
      <div className="rail-head"><BrandLockup/><button className="rail-toggle" aria-label={collapsed?'展开导航':'收起导航'} aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}>
       <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/></svg>
      </button></div>
      {!focusMode&&recordControl}

      <button id="workbench-live" className="return-live" aria-label="实时监测" title="实时监测" aria-current={viewName==='live'?'page':undefined} aria-controls="workbench-analysis" disabled={busy} onClick={showLive}>
       <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12h5l3-7 4 14 3-7h5"/></svg><span>实时监测</span>
      </button>
      <button id="workbench-file" aria-label="文件分析" title="文件分析" aria-current={viewName==='file'?'page':undefined} aria-controls={reportOpen&&hasLocalAudio?'workbench-analysis':'recording-library-panel'} disabled={busy} onClick={showFiles}>
       <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h7l2 2h9v11H3z"/></svg><span>文件分析</span>
      </button>
      <button className="report-button" aria-label="测量报告" title="测量报告" aria-current={reportOpen?'page':undefined} aria-controls={reportVisited?'workbench-report':undefined} onClick={()=>openReports()}>
       <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6zM9 11h6m-6 4h6"/></svg><span>测量报告</span>
      </button>
      <div className="rail-presets">
       <h3>工作区布局</h3>
       {[...factoryLayouts,...workspace.value.presets].map((preset,i)=><button key={preset.id} data-layout-preset={preset.id} title={preset.name} aria-label={preset.name} aria-pressed={workspace.value.activePreset===preset.id} onClick={()=>{
         workspace.change(loadWorkspacePreset(workspace.value,preset.id))
         if(reportOpen)closeReports()
         setBrowsingFiles(false)
       }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={['M3 4h18v16H3zM3 10h18M14 10v10','M3 17a9 9 0 1 1 18 0M12 16l4-6','M3 19h18M4 16l4-9 3 8 4-12 5 13','M3 6h9m3 0h6M3 11h5m3 0h10M3 16h13m3 0h2','M4 4v16M20 4v16M7 9h9l-3-3m4 9H8l3 3'][i]||'M3 4h18v16H3zM3 12h18M12 4v16'}/></svg>
        <span>{preset.name}</span>
       </button>)}
      </div>
     </nav>
    <div className="desk-stack">
    <header className="topbar">
      <div className="context-settings"><button className="device-summary" aria-label="采集设备设置" title={deviceSummary} onClick={()=>setModal('device')}><span>{deviceParts?.[1]||selected?.label||'未选择采集设备'}</span><small>{deviceDetails||'点击选择系统播放设备'}</small></button><div className="recording-format-info" aria-label="录音格式与采样率" title={'录音预设：'+recordingLabel(state.recordSettings)+'；'+rateSummary}><span>{recordingLabel(state.recordSettings)}</span><small>{rateSummary}</small></div></div>
      <div className="top-status">
        {focusMode&&recordControl}
        <span className={'live-badge '+(isRecording?'is-rec':captureError?'capture-fault':state.active?'is-live':'')} role="status"><i />{captureStatus}</span>
        <button type="button" className="header-settings" aria-label="设置与帮助" title="设置与帮助" aria-haspopup="dialog" onClick={()=>openSettings('display')}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10 3h4l.6 2.7 1.3.8 2.6-.9 2 3.5-2 1.9v2l2 1.9-2 3.5-2.6-.9-1.3.8L14 21h-4l-.6-2.7-1.3-.8-2.6.9-2-3.5 2-1.9v-2l-2-1.9 2-3.5 2.6.9 1.3-.8z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        </button>
        <div className="sidebar-tools" role="group" aria-label="工作区视图">
          <button className="focus-toggle" aria-label={focusMode?'退出专注模式':'专注模式'} aria-pressed={focusMode}
           aria-keyshortcuts={'Control+Shift+\\'} title={(focusMode?'退出专注模式':'专注模式')+'（Ctrl + Shift + \\）'} onClick={toggleFocus}>
           <svg viewBox="0 0 24 24" aria-hidden="true"><path d={focusMode?'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6':'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5'}/></svg>
          </button>
          {(!libraryOpen||drawer)&&!narrow&&!focusMode&&<button className="library-peek" aria-label="临时查看音频文件" title="临时查看音频文件" aria-haspopup="dialog" onClick={peekLibrary}>
           <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12Q12-2 21 12Q12 26 3 12Z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>}
          <button className="library-toggle" aria-expanded={libraryOpen} aria-controls="recording-library-panel"
           aria-label={libraryOpen?'收起音频列表':'展开音频列表'} aria-keyshortcuts={'Control+\\'}
           title={(libraryOpen?'收起音频列表':focusMode||narrow?'临时查看音频文件':'展开音频列表')+'（Ctrl + \\）'} onClick={toggleLibrary}>
           <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/></svg>
          </button>
        </div>
      </div>
    </header>
    {state.captureProgress&&!reportOpen&&<div className="error-banner" role="status"><span>{state.captureProgress}</span><button onClick={()=>run('capture.cancel')}>取消</button></div>}
    {state.captureError&&<div className="error-banner" role="alert"><strong>打开 Trace 会话失败</strong><span>{userError(state.captureError)}</span></div>}
    {state.support?.previousInterrupted&&!dismissedRecovery&&<div className="error-banner" role="status"><strong>上次未正常退出</strong><span>请检查录音与恢复状态；可在帮助中导出诊断。</span><button onClick={()=>{showLibrary(true);setDismissedRecovery(true)}}>查看音频文件</button><button onClick={()=>setDismissedRecovery(true)}>关闭提示</button></div>}
    <div className="workbench-body">

     {fileLanding&&!reportOpen&&<section className="workbench-file-empty" aria-labelledby="workbench-file-empty-title"><div className="file-empty-content">
       <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h7l2 2h9v11H3zM7 14h2l2-3 2 5 2-2h2"/></svg>
       <h2 id="workbench-file-empty-title">选择一份音频开始分析</h2>
       <p>录音、已保存的缓存和导入素材都在右侧音频列表。</p>
       {!libraryOpen&&<button type="button" aria-controls="recording-library-panel" onClick={()=>showLibrary(true)}>打开音频列表</button>}
     </div></section>}
     <div className="workbench-analysis" id="workbench-analysis" hidden={reportOpen||fileLanding}>
    <div className="workbench-heading"><WorkbenchSourceBar inputs={viewInputs} file={file} busy={busy} run={run} inspectAt={inspectAt} changeWindow={changeWindow} changeDisplay={changeDisplay} setRecordWindow={setRecordWindow} isRecording={isRecording}/><WorkspaceToolbar value={workspace.value} change={workspace.change} error={workspace.error} retry={workspace.retry}/></div>
    {!workspace.value.locked&&<div className="layout-edit-hint" role="status"><span>拖动标题移动仪器 · 拖动分隔线调整大小</span><span>也可在仪器设置中选择“移动仪器”</span></div>}
    <TargetStripContainer inputs={viewInputs} settings={targets} wholeSummary={wholeSummary} file={file} isRecording={isRecording} multiRegion={multiRegion} configure={openTargets}/>
    {feedbackFile&&!feedbackFile.temporary&&(feedbackFile.analysisPhase!=='ready'||feedbackFile.error?.startsWith('FILE_SNAPSHOT_FAILED:'))&&<section className="current-file-feedback" aria-label="当前文件分析任务" data-feedback-source={feedbackFile.id}><span title={feedbackFile.label}>{feedbackFile.label}</span><AnalysisFeedback file={feedbackFile} job={timelineJob} busy={busy||isRecording} retry={()=>run('playback.retryAnalysis',{playbackId:feedbackFile.id})}/></section>}
    {file?<TimelineTags key={file.id} file={file} recording={isRecording} busy={busy} blocked={Boolean(reportOpen||fileLanding||modal||drawer)} request={command} manage={()=>openReports('markers')} onNavigate={navigateTag} seek={positionFrame=>run('playback.seek',{playbackId:file.id,positionFrame,resume:false})} changeWindow={changeWindow} selectionMode={selectionMode} setSelectionMode={setSelectionMode} run={run} {...markerKeys}/>:
     !isRecording&&(state.active||chrome.replayAvailable)&&<LiveTags key={state.deviceId} active={state.active} available={chrome.replayAvailable} busy={busy} blocked={Boolean(reportOpen||fileLanding||modal||drawer)} deviceId={state.deviceId} markers={state.liveMarkers} request={command} {...markerKeys}/>}
    <div id="workbench-instruments" className="workbench-instruments">
    <WorkspaceFrame inputs={viewInputs} file={file}>
      <TimelinePreviewProvider><InstrumentWorkspace value={workspace.value} change={workspace.change} settingsContent={settingsContent} contents={contents}/></TimelinePreviewProvider>
    </WorkspaceFrame>
    </div>
    <SelectionStatsRow inputs={viewInputs} file={file} hidden={workspace.value.layout.hidden.includes('comparison')}/>
     </div>
     {reportVisited&&<section id="workbench-report" className="workbench-report" aria-labelledby="workbench-report-title" hidden={!reportOpen}>
      <header><div><h2 id="workbench-report-title" tabIndex={-1}>报告</h2><small title={viewingLabel}>{viewingLabel}</small></div><button onClick={closeReports}>{fileLanding?'返回文件':file?'返回时间轴':'返回实时'}</button></header>
      <ReportPanel section={reportSection} setSection={setReportSection} active={reportOpen} file={fileLanding?null:file} targets={targets} jobs={state.reportJobs||[]} recording={isRecording} progress={state.captureProgress} request={reportRequest} onNavigate={closeReports}/>
     </section>}
    </div>
    {workbenchAlertCount>0&&<section className="workbench-alerts" aria-label="工作台提示">
      {workbenchAlertCount>1&&<div className="workbench-alert-summary"><span>工作台提示 <b>{workbenchAlertCount}</b></span>
        <button type="button" aria-controls="workbench-alert-list" onClick={showNextAlert}>下一条</button>
      </div>}
      <div className="workbench-alert-list" id="workbench-alert-list" ref={workbenchAlertList}>
    {captureError&&<div className="error-banner" role="alert" data-feedback-kind="capture"><strong>采集来源需要处理</strong><span>{snapshotFailure?'录音数据更新失败，已停止本次录音并保留已写入的文件。请重新连接后重试。':'声音来源暂不可用，请重试或选择其他设备。'}</span><button onClick={()=>setModal('device')}>采集设备</button>{snapshotFailure&&<button onClick={()=>showLibrary(true)}>查看录音</button>}{state.deviceId&&!isRecording&&!file?.outputReady&&<button disabled={busy} onClick={()=>run('live.start',{deviceId:state.deviceId})}>重新连接</button>}</div>}
    {showFileError&&fileError&&<div className="error-banner" role="alert" data-feedback-kind="file" data-feedback-source={file?.id}><strong>{history?'实时缓存需要处理':'当前文件需要处理'}</strong><span>{userError(fileError)}；历史数据仍可查看。</span>{!history&&<button onClick={()=>showLibrary()}>查看文件</button>}<button disabled={busy||isRecording} onClick={()=>file&&run('playback.play',{playbackId:file.id})}>重试回听</button></div>}
    {operationError&&<div className="error-banner" role="alert" data-feedback-kind="operation"><strong>操作未完成</strong><span>{operationError}</span><button disabled={busy} onClick={()=>command('app.copyDiagnostics').then(()=>setCopied(true)).catch(()=>{})}>{copied?'已复制诊断':'复制诊断'}</button><button onClick={()=>setMessage('')}>关闭提示</button></div>}
    {state.preferencesError&&<div className="error-banner" role="status"><strong>设置未保存</strong><span>设置文件暂时被占用或无法写入；已保留上次保存的配置。</span><button onClick={()=>void command('preferences.retry').catch(()=>{})}>重试保存</button></div>}
      </div>
    </section>}
    {!fileLanding&&<ContinuityBar inputs={viewInputs}/>}

    <footer className="transport">
      {file&&(!reportOpen&&!fileLanding||file.outputReady)&&<div className="transport-buttons" role="group" aria-label={history?'实时缓存回听':'文件回听'}>
        {!reportOpen&&!fileLanding&&<>
          <button className="transport-icon file-home" aria-label="起点" title="起点（Home）：定位到当前文件或缓存开头" disabled={busy} onClick={()=>run('playback.seek',{playbackId:file.id,positionFrame:'0',resume:false})}><TransportIcon kind="start"/></button>
          <button className="transport-icon file-end" aria-label="终点" title="终点（End）：定位到当前文件或缓存末尾" disabled={busy} onClick={()=>run('playback.seek',{playbackId:file.id,positionFrame:file.totalFrames,resume:false})}><TransportIcon kind="end"/></button>
        </>}
        <button className="transport-icon play-button" aria-label={file.outputReady?'暂停':'播放'} aria-pressed={Boolean(file.outputReady)} title={file.outputReady?'暂停（Space）':'播放（Space）'} disabled={busy||isRecording} onClick={togglePlayback}><TransportIcon kind={file.outputReady?'pause':'play'}/></button>
      </div>}
      {!reportOpen&&!fileLanding&&history&&<button className="return-latest" disabled={busy} onClick={()=>run('view.live')}>返回最新</button>}
      {!reportOpen&&!fileLanding&&!file&&<>
        <button className="reset-button" disabled={busy||!state.active||isRecording} onClick={()=>run('live.reset')} title="重新开始本轮响度统计"><Icon name="reset"/></button>
        <button className="monitor-button" disabled={busy||!state.deviceId||isRecording} onClick={()=>state.monitoringRequested?run('live.stop'):run('live.start',{deviceId:state.deviceId})}>{state.monitoringRequested?'停止监测':'开始监测'}</button>
        <button className="file-export-button" disabled={busy||isRecording||!chrome.replayAvailable||!state.deviceId} title="将最近缓存按录音设置保存为独立文件" onClick={()=>void saveCache({deviceId:state.deviceId})}>保存缓存</button>
      </>}
      {(!reportOpen&&!fileLanding||isRecording||file?.outputReady)&&<TransportElapsed inputs={viewInputs} isRecording={isRecording} file={file}/>}
      <div className="transport-spacer"/>
      {!reportOpen&&!fileLanding&&file&&<label className="monitor-gain">音量<input aria-label={history?'缓存回听音量':'文件回听音量'} type="range" min="0" max="1" step=".01" value={state.reference?.active?state.reference[state.reference.active]?.gain??file?.gain??1:file?.gain??1} disabled={!file||busy} onChange={e=>file&&run('playback.volume',{playbackId:file.id,gain:Number(e.target.value)})}/><span>{Math.round((state.reference?.active?state.reference[state.reference.active]?.gain??file?.gain??1:file?.gain??1)*100)}%</span></label>}
      {!reportOpen&&!fileLanding&&file&&
        <button className="file-export-button" disabled={busy||isRecording} title={!file.temporary?'导出当前文件或选区':'将'+(file.selection?'选区':'整段缓存')+'按录音设置保存为独立文件'} onClick={()=>file.readonlyCapture?openReports('report'):!file.temporary?openExport({takeId:file.takeId,role:file.role,regionId:file.regionId,exportId:file.exportId,...(file.selection?{range:file.selection}:{})}):void saveCache({playbackId:file.id,useSelection:Boolean(file.selection)})}>{file.readonlyCapture?'导出报告':!file.temporary?'导出':'保存缓存'}</button>
      }

        <button data-open-files className="files-button" aria-expanded={libraryOpen} aria-controls="recording-library-panel" onClick={()=>{toggleLibrary()}}>音频文件 {(state.recordings?.length||0)+(state.imports?.length||0)}</button>

    </footer>

    {notice&&!modal&&(notice.failed||notice.recovery||notice.setup||!captureError&&!fileError&&!operationError)&&<OperationNotice notice={notice} busy={busy||isRecording} close={dismissNotice} open={()=>{
      if(notice.setup){openSettings('recording');dismissNotice();return}
      if(!notice.ready){showLibrary(Boolean(notice.recovery||notice.failed));dismissNotice();return}
      const take=state.recordings?.find(t=>t.id===notice.takeId),source=notice.exportId?{takeId:notice.takeId!,role:'export' as const,exportId:notice.exportId}:take?preferredSource(take):undefined
      if(source)run('file.open',{...source});dismissNotice()
    }} folder={()=>notice.exportId?run(state.exportJobs?.find(j=>j.id===notice.exportId)?.delivery?.phase==='ready'?'export.openDeliveryFolder':'export.openFolder',{exportId:notice.exportId}):run('record.openFolder',{takeId:notice.takeId})} retry={()=>run(state.exportJobs?.find(j=>j.id===notice.exportId)?.phase==='ready'?'export.saveCopy':'export.retry',{exportId:notice.exportId})}/>}
    </div>
    </div>
    <div className="library-backdrop" hidden={!libraryOpen||!drawer||Boolean(modal)} onClick={()=>setLibraryOpen(false)}/>
    <aside id="recording-library-panel" ref={libraryPanel} className="library-panel" data-drawer={drawer} hidden={!libraryOpen} inert={modal||!libraryOpen?true:undefined} role={drawer&&!modal?'dialog':'complementary'} aria-modal={drawer&&!modal?true:undefined} aria-label="音频文件" onKeyDown={e=>{
      if(e.defaultPrevented)return
      if(e.ctrlKey&&!e.altKey&&!e.metaKey&&e.key.toLowerCase()==='f'){e.preventDefault();e.stopPropagation();e.currentTarget.querySelector<HTMLInputElement>('input[aria-label="搜索音频文件"]')?.focus();return}
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setLibraryOpen(false);return}
      if(drawer)keepTabInScope(e)
    }}>
      {!drawer&&!narrow&&<LibraryDivider/>}
      <header><h2>音频文件</h2><small>选中后查看 · 双击回听</small>
       {drawer&&!narrow&&<button className="pin-library" title={focusMode?'退出专注模式并固定音频列表':'固定到右侧'} onClick={pinLibrary}>固定</button>}<button aria-label="关闭音频文件" onClick={()=>setLibraryOpen(false)}>×</button></header>
      <div className="capture-library-actions">
       <button disabled={busy||isRecording||Boolean(state.captureProgress)} onClick={()=>run('capture.open')}>打开 Trace 会话</button>
       {state.capturePreview&&<button onClick={()=>setModal('capture')}>查看已打开的分析会话</button>}
      </div>
      <RecordingLibrary state={state} busy={busy||isRecording} visible={libraryOpen&&!modal} attentionRequest={libraryAttention} pending={libraryPending} playbackError={libraryError} dismissError={()=>setLibraryError('')} run={run} request={command} onOpen={openLibrarySource} onExport={openExport}/>
    </aside>
    {modal && <div className="modal-backdrop" onMouseDown={e => { if(e.target===e.currentTarget&&!busy)setModal(null) }}>
      <section className={'trace-modal '+(modal==='capture'?'report-modal':'')} role="dialog" aria-modal="true" aria-labelledby="modal-title" onKeyDown={e => {
        if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(!busy)setModal(null);return}
        keepTabInScope(e)
      }}>
        <header><h2 id="modal-title">{modal==='device'?'采集设备':modal==='settings'?'设置与帮助':modal==='export'?'导出音频':modal==='capture'?'Trace 会话':'音频文件'}</h2><button aria-label="关闭对话框" onClick={()=>setModal(null)}>×</button></header>
        {modal==='settings'&&settingsError&&<p className="error-banner" role="alert">{settingsError}</p>}
        {modal==='device'?    <div className="settings-content device-settings">
      <label className="source-select">系统播放设备<select aria-label="系统播放设备" title={selected?.label} value={state.deviceId} disabled={busy||isRecording||Boolean(file?.outputReady)} onChange={e => run('devices.select', { deviceId: e.target.value })}>
        {!state.deviceId && <option value="">选择播放设备</option>}
        {devices.map(d => <option key={d.id} value={d.id} disabled={!d.supported}>{d.label}{d.isDefault ? ' · 默认' : ''}{!d.supported ? ' · 不支持' : ''}</option>)}
      </select></label>
      <button className="icon-button" aria-label="刷新设备" title="刷新设备列表" disabled={busy} onClick={() => command('devices.list').then(result => setDevices(result as Device[])).catch(() => {})}><Icon name="reset" /></button>
      <div className="device-format">{format ? <><b>{format.sampleRate / 1000} <span>kHz</span></b><span>{format.channelCount === 1 ? '单声道' : '双声道'}</span><span>{format.encoding === 'ieee-float' ? 'Float ' : 'PCM '}{format.containerBits}</span></> : <span>等待设备格式</span>}</div>
    </div>


        :modal==='capture'&&state.capturePreview?<CaptureAnalysisPanel key={state.captureOpenedId} archiveId={state.captureOpenedId!} preview={state.capturePreview} request={command}/>
        :modal==='settings'?<DisplaySettingsForm
          initialSection={initialSettingsSection} targets={targets}
          recording={<fieldset className="recording-settings-group" disabled={busy||isRecording}>
            <RecordSettingsForm embedded value={draft} change={setDraft} busy={busy||isRecording}
              directoryBusy={Boolean(state.exportJobs?.some(j=>!['ready','failed','cancelled'].includes(j.phase)))}
              sourceRate={format?.sampleRate} sourceChannels={format?.channelCount}
              capacity={state.recordingCapacity?.directory===state.recordDirectory?state.recordingCapacity:undefined}
              directory={state.recordDirectory} chooseDirectory={()=>run('record.chooseDirectory')} apply={()=>{}}/>
          </fieldset>}
          support={state.support} confirmExit={state.confirmExitWhileRecording!==false} theme={state.instrumentTheme||defaultThemeId}
          liveCacheSeconds={state.liveCacheSeconds??defaultLiveCacheSeconds} activeLiveCacheSeconds={state.active?state.activeLiveCacheSeconds:undefined}
          markerShortcuts={state.markerShortcuts} markerShortcutConflict={state.markerShortcutConflict}
          request={command} value={{...displaySettings,waveGain:gain}} busy={busy} apply={applySettings}/>
        :modal==='export'&&exportSource?exportDescription?<ExportDialog
          source={exportSource} description={exportDescription} saved={state.lastExportPreset} saveCopyDefault={state.lastExportSaveCopy===true}
          remember={preset=>queueLatest('exportPrefs','export.configure',{...preset})} busy={busy}
          submit={(preset,selection,saveCopy)=>command('export.start',{...exportSource,range:selection?exportSource.range:undefined,preset,saveCopy}).then(data=>{const result=data as {jobId?:string}|null;if(result?.jobId){trackExport(result.jobId);setModal(null)}}).catch(()=>{})}/>:<div className="settings-content" role="status">{exportInfoError||'正在读取文件信息…'}{exportInfoError&&<button onClick={()=>setExportSource({...exportSource})}>重试</button>}</div>:null}

      </section>
    </div>}
  </main>
}
