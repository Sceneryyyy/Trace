import {useEffect,useRef,useState,type FormEvent} from 'react'
import {capturePageColumns,type CaptureMode,type CapturePreview,type CaptureSlice} from '../captureArchiveTypes'
import type {Command,PlaybackView} from '../shared'
import {userError} from '../userErrors'
import './capture.css'

type Request=(command:Command,payload?:Record<string,unknown>)=>Promise<unknown>

export function CaptureExportControl({file,recording,progress,request}:{file?:PlaybackView|null;recording:boolean;progress?:string|null;request:Request}){
 const [mode,setMode]=useState<CaptureMode>('audio')
 const [selection,setSelection]=useState(true)
 const [working,setWorking]=useState(false)
 const [message,setMessage]=useState('')
 const [error,setError]=useState('')
 const selected=mode==='analysis'&&selection&&Boolean(file?.selection)
 const ready=file&&!file.temporary&&!recording&&file.analysisPhase==='ready'&&(!selected||file.selectionAnalysis?.phase==='ready')
 const submit=async(event:FormEvent)=>{
  event.preventDefault()
  if(!file||!ready||working||progress)return
  setError('');setMessage('');setWorking(true)
  try{
   const result=await request('capture.export',{playbackId:file.id,mode,selection:selected}) as {path?:string}
   if(result?.path)setMessage('已导出 '+result.path)
  }catch(cause){setError(userError(cause))}
  finally{setWorking(false)}
 }
 return <form className="capture-export" onSubmit={event=>void submit(event)}>
  <div><strong>录音会话</strong><small>{mode==='audio'?'分享整段音频，可回听和重新分析。':'包含数值声谱和测量数据，可在没有音频时查阅。'} 包含复核标记和备注。单个会话最多 2 GiB。</small></div>
  <label>内容<select value={mode} disabled={working} onChange={event=>setMode(event.target.value as CaptureMode)}>
   <option value="audio">完整会话 · 含音频</option><option value="analysis">仅分析数据</option>
  </select></label>
  {mode==='analysis'&&<label>范围<select value={selected?'selection':'whole'} disabled={working} onChange={event=>setSelection(event.target.value==='selection')}>
   <option value="whole">整段</option><option value="selection" disabled={!file?.selection}>当前选区</option>
  </select></label>}
  <button disabled={!ready||working||Boolean(progress)}>导出会话</button>
  {working&&progress&&<button type="button" onClick={()=>void request('capture.cancel').catch(cause=>setError(userError(cause)))}>取消</button>}
  {working&&<small role="status">{progress||'选择保存位置…'}</small>}
  {message&&<small className="capture-feedback" role="status">{message}</small>}
  {error&&<small className="capture-feedback report-error" role="alert">{error}</small>}
 </form>
}

const states=['未覆盖','就绪','缺口','错误']
const integrity={complete:'完整',estimated:'含估计区间',gaps:'存在中断',unknown:'待核实'}
const eventNames={'true-peak':'TP 超限','integrated-high':'累计 I 高于目标','integrated-low':'累计 I 低于目标','momentary-high':'M 超限','short-term-high':'S 超限','data-gap':'电平缺口','data-error':'电平错误','loudness-gap':'响度缺口','loudness-error':'响度错误'}
const format=(value:number|null)=>value===null?'—':value.toFixed(2)

export function CaptureAnalysisPanel({archiveId,preview,request}:{archiveId:string;preview:CapturePreview;request:Request}){
 const {manifest:m,waveform,loudness,events,summary}=preview
 const rate=m.source.sampleRate, spectrum=m.spectrum!
 const limit=Math.max(0,spectrum.columns-capturePageColumns)
 const firstAt=(time:number)=>Math.max(0,Math.min(limit,Math.floor((time*rate-Number(spectrum.firstFrame))/spectrum.hop)))
 const [first,setFirst]=useState(()=>firstAt(Number(m.view.positionFrame)/rate))
 const [time,setTime]=useState('')
 const [channel,setChannel]=useState(0)
 const [slice,setSlice]=useState<CaptureSlice|null>(null)
 const [error,setError]=useState('')
 const [point,setPoint]=useState<{col:number;bin:number}|null>(null)
 const [eventLimit,setEventLimit]=useState(20)
 const canvas=useRef<HTMLCanvasElement>(null), wave=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  let active=true
  setSlice(null);setPoint(null);setError('')
  if(spectrum.columns)void request('capture.slice',{archiveId,first,channel}).then(value=>{if(active)setSlice(value as CaptureSlice)}).catch(cause=>{if(active)setError(userError(cause))})
  return ()=>{active=false}
 },[archiveId,first,channel,request,spectrum.columns])
 useEffect(()=>{
  const ctx=canvas.current?.getContext('2d')
  if(!ctx||!slice)return
  const width=slice.columns,height=Math.min(512,spectrum.bins),pixels=ctx.createImageData(width,height)
  for(let x=0;x<width;x++)for(let y=0;y<height;y++){
   const low=Math.floor((height-1-y)*spectrum.bins/height),high=Math.ceil((height-y)*spectrum.bins/height)
   let level=-Infinity
   for(let bin=low;bin<high;bin++)level=Math.max(level,slice.values[x*spectrum.bins+bin])
   const status=slice.statuses[x],offset=(y*width+x)*4
   const amount=Math.max(0,Math.min(1,(level+100)/100))
   const valid=status===1,shade=(x+y)%7<2?54:23
   pixels.data[offset]=valid?12+amount*216:shade
   pixels.data[offset+1]=valid?18+amount*211:shade
   pixels.data[offset+2]=valid?29+Math.sqrt(amount)*121:shade
   pixels.data[offset+3]=255
  }
  ctx.putImageData(pixels,0,0)
 },[slice,spectrum.bins])
 useEffect(()=>{
  const ctx=wave.current?.getContext('2d')
  if(!ctx)return
  const width=900,height=56,start=Number(m.scope.startFrame),length=Number(m.scope.endFrame)-start
  ctx.clearRect(0,0,width,height);ctx.strokeStyle=getComputedStyle(wave.current!).getPropertyValue('--signal').trim();ctx.beginPath()
  for(const cell of waveform){
   const x=Math.max(0,Math.min(width-1,((Number(cell.endFrame)+Number(cell.startFrame))/2-start)/length*width))
   const y=(value:number)=>(1-Math.max(-1,Math.min(1,value)))*height/2
   if(!(cell.flags&4)){ctx.moveTo(x,y(cell.min[channel]));ctx.lineTo(x,y(cell.max[channel]))}
  }
  ctx.stroke()
 },[waveform,channel,m.scope])
 const seconds=(frame:number)=>((Number(spectrum.firstFrame)+frame*spectrum.hop)/rate).toFixed(3)
 const lower=(Number(m.scope.startFrame)/rate).toFixed(3),upper=(Number(m.scope.endFrame)/rate).toFixed(3)
 const selectTime=(event:FormEvent)=>{event.preventDefault();const value=Number(time);if(time.trim()&&Number.isFinite(value))setFirst(firstAt(value))}
 const pointBin=point?.bin??0,pointCol=point?.col??0,pointStatus=slice?.statuses[pointCol]
 const value=slice?.values[pointCol*spectrum.bins+pointBin]
 const loudnessAt=point&&loudness.filter(row=>Number(row.frame)<=Number(spectrum.firstFrame)+(first+pointCol)*spectrum.hop).pop()
 const loudValue=(metric:CapturePreview['loudness'][number]['m'])=>metric.status==='silence'?'−∞':format(metric.value)
 return <div className="capture-analysis">
  <header><strong>{m.source.label}</strong><span>仅分析数据 · {rate} Hz · {m.source.channels} 声道 · {integrity[m.source.integrity.state]}</span></header>
  <div className="capture-metrics"><span>I {format(summary.integrated)} LUFS</span><span>LRA {format(summary.lra)} LU</span><span>TP {format(summary.truePeak)} dBTP</span><span>{summary.events} 条测量事件</span></div>
  <canvas className="capture-wave" ref={wave} width={900} height={56} aria-label="选定声道的录音波形" role="img"/>
  <div className="capture-axis"><span>{lower} s</span><span>{upper} s</span></div>
  {!!spectrum.columns&&<div className="capture-navigation">
   {spectrum.channels>1&&<label>声道 <select value={channel} onChange={event=>setChannel(Number(event.target.value))}><option value={0}>左</option><option value={1}>右</option></select></label>}
   <form onSubmit={selectTime}><label>定位到秒 <input type="number" step="any" min={lower} max={upper} value={time} onChange={event=>setTime(event.target.value)} placeholder={seconds(first)}/></label><button>定位</button></form>
   <button disabled={!first} onClick={()=>setFirst(Math.max(0,first-capturePageColumns))}>前一段</button>
   <button disabled={first>=limit} onClick={()=>setFirst(Math.min(limit,first+capturePageColumns))}>后一段</button>
  </div>}
  {error&&<p role="alert">{error}</p>}
  {!spectrum.columns&&<p>所选范围没有完整 FFT 窗口。</p>}
  {!!spectrum.columns&&!error&&!slice&&<p role="status">正在读取时频数据…</p>}
  {slice&&<>
   <div className="capture-axis"><span>{(rate/2000).toFixed(1)} kHz</span><span>FFT {spectrum.fftSize} · {(rate/spectrum.fftSize).toFixed(2)} Hz/点</span></div>
   <canvas className="capture-spectrum" ref={canvas} width={slice.columns} height={Math.min(512,spectrum.bins)}
    aria-label="数值声谱图，方向键查询频点" tabIndex={0} onFocus={()=>setPoint(current=>current||{col:0,bin:0})}
    onPointerMove={event=>{const bounds=event.currentTarget.getBoundingClientRect();setPoint({
     col:Math.max(0,Math.min(slice.columns-1,Math.floor((event.clientX-bounds.left)/bounds.width*slice.columns))),
     bin:Math.max(0,Math.min(spectrum.bins-1,Math.round((1-(event.clientY-bounds.top)/bounds.height)*(spectrum.bins-1))))
    })}}
    onKeyDown={event=>{
     const step={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,-1],ArrowUp:[0,1]}[event.key]
     if(!step)return
     event.preventDefault();setPoint(current=>({col:Math.max(0,Math.min(slice.columns-1,(current?.col||0)+step[0])),bin:Math.max(0,Math.min(spectrum.bins-1,(current?.bin||0)+step[1]))}))
    }}/>
   <div className="capture-axis"><span>{seconds(first)} s</span><span>0 Hz · {seconds(first+slice.columns-1)} s</span></div>
   <output className="capture-readout">{point?seconds(first+pointCol)+' s · '+(pointBin*rate/spectrum.fftSize).toFixed(2)+' Hz · '+(pointStatus===1?(value===-Infinity?'−∞':value?.toFixed(2))+' dBFS':states[pointStatus||0]):'悬停或用方向键查询频点 · 色阶 −100 至 0 dBFS'}</output>
   {loudnessAt&&<small>邻近响度读数 · M {loudValue(loudnessAt.m)} · S {loudValue(loudnessAt.s)} · I {loudValue(loudnessAt.i)} LUFS</small>}
  </>}
  {!!events.length&&<details><summary>测量事件 · {events.length} / {summary.events}</summary><ul>{events.slice(0,eventLimit).map((event,index)=><li key={index}><button disabled={!spectrum.columns} onClick={()=>setFirst(firstAt(Number(event.startFrame)/rate))}>{(Number(event.startFrame)/rate).toFixed(3)} s · {eventNames[event.kind]}</button>{event.extreme!==null&&<span> {event.extreme.toFixed(2)} {event.kind==='true-peak'?'dBTP':'LUFS'}</span>}</li>)}</ul>{eventLimit<events.length&&<button onClick={()=>setEventLimit(limit=>limit+20)}>显示更多</button>}</details>}
  {!!m.markers.length&&<details><summary>复核标记 · {m.markers.length}</summary><ul>{m.markers.map(marker=><li key={marker.id}><button disabled={!spectrum.columns} onClick={()=>setFirst(firstAt(Number(marker.startFrame)/rate))}>{(Number(marker.startFrame)/rate).toFixed(3)} s · {marker.label}</button>{marker.comment&&<span> {marker.comment}</span>}</li>)}</ul></details>}
 </div>
}
