import {spectrumPixels} from '../spectrumDisplay'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {canvasSurface} from './canvasSurface'
import {instrumentConfigKey,type InstrumentSettings} from '../instrumentTypes'
import type {ReferenceView,ReferencePacket,ReferencePeerView,ReferenceSlot} from '../referenceTypes'
import type {Command,Metric,PlaybackView} from '../shared'
import {assetFormatLabel} from '../assetFormat'
import {userError} from '../userErrors'
import './reference.css'
import {useRendererTheme} from './themeRuntime'
const metric=(m?:Metric)=>m?.status==='silence'?'−∞':m?.status==='ready'&&m.value!==null?m.value.toFixed(1):'—'
function RangeEditor({peer,slot,apply}:{peer:ReferencePeerView;slot:ReferenceSlot;apply:(slot:ReferenceSlot,a:string,b:string)=>void}){
 const [a,setA]=useState(''),[b,setB]=useState('')
 useEffect(()=>{setA(String(Number(peer.range.startFrame)/peer.sampleRate));setB(String(Number(peer.range.endFrame)/peer.sampleRate))},[peer.id,peer.range.startFrame,peer.range.endFrame])
 return <div className="reference-range"><b>{slot.toUpperCase()} 范围 · s</b><input aria-label={slot.toUpperCase()+' 比较起点'} type="number" min="0" step=".001" value={a} onChange={e=>setA(e.target.value)}/><span>～</span><input aria-label={slot.toUpperCase()+' 比较终点'} type="number" min="0" step=".001" value={b} onChange={e=>setB(e.target.value)}/><button onClick={()=>{const x=Number(a)*peer.sampleRate,y=Number(b)*peer.sampleRate;if(Number.isFinite(x)&&Number.isFinite(y))apply(slot,String(Math.round(x)),String(Math.round(y)))}}>应用</button><button onClick={()=>apply(slot,'0',peer.frames)}>整段</button></div>
}
export function ReferencePanel({value,settings,recording,file,request,choose}:{value?:ReferenceView;settings:InstrumentSettings;recording:boolean;file?:PlaybackView|null;request:(name:Command,payload?:Record<string,unknown>)=>Promise<unknown>;choose:()=>void}){
 const [packet,setPacket]=useState<ReferencePacket>(),[error,setError]=useState(''),[offset,setOffset]=useState('0'),[hoverHz,setHoverHz]=useState<number|null>(null),canvas=useRef<HTMLCanvasElement>(null),theme=useRendererTheme()
 useEffect(()=>window.trace.onReference(setPacket),[]);useEffect(()=>setOffset(String(Number(value?.offsetNs||0)/1e9)),[value?.offsetNs])
 const current=packet&&packet.version===value?.version&&packet.configKey===instrumentConfigKey(settings)?packet:undefined
 useLayoutEffect(()=>setHoverHz(null),[value?.version,settings.channel,settings.fftSize])
 const hover=hoverHz!==null&&current?.phase==='ready'?[current.a,current.b].map(p=>{
  if(!p||!['ready','silence'].includes(p.status))return ''
  const label=p.slot.toUpperCase()
  if(hoverHz<p.binHz)return label+'：低频显示插值（首个正频点 '+p.binHz.toFixed(2)+' Hz）'
  if(hoverHz>(p.powers.length-1)*p.binHz)return label+'：超出频率范围'
  const bin=Math.round(hoverHz/p.binHz),power=p.powers[bin]
  return label+' '+(bin*p.binHz).toFixed(1)+' Hz / '+(power>0?(10*Math.log10(power)).toFixed(2):'−∞')+' dBFS'
 }).filter(Boolean).join(' · '):''
 const act=(name:Command,payload:Record<string,unknown>={})=>{setError('');void request(name,payload).catch(e=>setError(userError(e)))}
 const configure=(linked=value?.linked!==false,text=offset)=>{const n=Number(text);if(!Number.isFinite(n)||Math.abs(n)>86400){setError('偏移范围为 ±86400 秒。');return}act('reference.configure',{offsetNs:String(Math.round(n*1e9)),linked})}
 useLayoutEffect(()=>{const el=canvas.current;if(!el)return;const tk=theme.tokens;const paint=()=>{const surface=canvasSurface(el);if(!surface)return;const {context:c,rect}=surface,l=42,r=rect.width-12,t=12,b=rect.height-25,lo=settings.minFrequency,hi=settings.maxFrequency
  const x=(f:number)=>l+Math.log(f/lo)/Math.log(hi/lo)*(r-l),y=(d:number)=>b-(d-settings.minDecibels)/(settings.maxDecibels-settings.minDecibels)*(b-t);c.font='10px "JetBrains Mono",monospace';c.lineWidth=1
  for(const f of [20,100,1000,10000,20000,40000])if(f>=lo&&f<=hi){c.strokeStyle=tk['grid'];c.beginPath();c.moveTo(x(f),t);c.lineTo(x(f),b);c.stroke();c.fillStyle=tk['axis-text'];c.textAlign='center';c.fillText(f>=1000?f/1000+'k':String(f),x(f),rect.height-8)}
  for(let d=Math.ceil(settings.minDecibels/24)*24;d<=settings.maxDecibels;d+=24){c.strokeStyle=tk['grid'];c.beginPath();c.moveTo(l,y(d));c.lineTo(r,y(d));c.stroke();c.fillStyle=tk['axis-text'];c.textAlign='right';c.fillText(String(d),l-5,y(d)+3)}
  c.save();c.beginPath();c.rect(l,t,Math.max(1,r-l),Math.max(1,b-t));c.clip()
  if(current?.phase==='ready')for(const [data,color,dash]of [[current.a,tk['ref-a'],[]],[current.b,tk['ref-b'],[5,3]]] as const){if(!data||!['ready','silence'].includes(data.status)||!(data.powers instanceof Float64Array)||data.powers.length>8193)continue;c.strokeStyle=color;c.setLineDash([...dash]);c.lineWidth=1.4;c.beginPath();let connected=false
   for(const point of spectrumPixels(data.powers,data.binHz,lo,hi,Math.max(1,r-l),settings)){
    if(point.decibels===null){connected=false;continue}
    const py=y(Math.max(settings.minDecibels,point.decibels))
    if(connected)c.lineTo(x(point.frequency),py);else c.moveTo(x(point.frequency),py)
    connected=true
   }c.stroke()}
  c.restore();el.dataset.referenceVersion=String(value?.version||0);el.dataset.referencePhase=current?.phase||'waiting'
 };paint();const resize=new ResizeObserver(paint);resize.observe(el);return()=>resize.disconnect()},[current,settings,value?.version,theme])
 const summary=(slot:ReferenceSlot)=>value?.[slot]?.analysis?.summary
 const status=recording?'录音中暂停频谱对照':!value?.a?'打开主素材 A':value.pending?'正在准备参考：'+value.pending:!value.b?'从音频文件中设置参考 B':!value.active?'点击 A 或 B 查看':current?.phase==='error'?'频谱暂不可用':current?.phase==='unavailable'?'当前游标不在比较范围内':!current?'等待频谱':!['stereo','left'].includes(settings.channel)&&(value.a.channelCount===1||value.b.channelCount===1)?'单声道素材不支持当前声道模式，请选择声道能量或左声道':current.a?.status==='silence'&&current.b?.status==='silence'?'当前两个窗口均为静音':current.a?.status==='silence'?'A 当前窗口为静音':current.b?.status==='silence'?'B 当前窗口为静音':current.a?.status==='insufficient'||current.b?.status==='insufficient'?'将游标移到有完整频谱窗口的位置':''
 if(!value?.a&&!value?.b)return <div className="reference-panel reference-empty"><p>从音频文件中查看主素材 A，再设置参考 B。</p><button onClick={choose}>选择素材</button>{value?.pending&&<p role="status">正在准备参考：{value.pending}<button onClick={()=>act('reference.clear')}>取消准备</button></p>}{(error||value?.error)&&<p role="status" className="reference-error">{error||userError(value?.error)}<button onClick={()=>act('reference.retry')}>重试</button></p>}</div>
 const complete=Boolean(value?.a&&value?.b)
 return <div className="reference-panel">
  <div className="reference-sources">{(['a','b'] as const).map(slot=>{const peer=value?.[slot],ready=peer?.analysis?.phase==='ready';return <section key={slot} className={'reference-source '+(value?.active===slot?'is-active':'')} data-reference-slot={slot}><div><button aria-label={'切换到 '+slot.toUpperCase()+' '+(slot==='a'?'主素材':'参考')} disabled={recording||!ready} aria-pressed={value?.active===slot} onClick={()=>act('reference.activate',{slot})}>{slot.toUpperCase()} {slot==='a'?'主素材':'参考'}</button><button disabled={recording||!ready} title="暂停回听并定位到此素材的比较范围起点" onClick={()=>act('reference.activate',{slot,atStart:true})}>起点</button></div><strong title={peer?.label}>{peer?.label||(slot==='a'?'未选择主素材':'未设置参考')}</strong><small>{peer?assetFormatLabel(peer.format):' '}</small>{peer?.analysis?.phase!=='ready'&&peer&&<small>{peer.analysis?.phase==='failed'?'分析失败':peer.analysis?.phase==='cancelled'?'分析已取消':'正在分析范围'}</small>}<small>{peer?'范围 '+(Number(peer.range.startFrame)/peer.sampleRate).toFixed(3)+' ～ '+(Number(peer.range.endFrame)/peer.sampleRate).toFixed(3)+' s':' '}</small></section>})}</div>
  <div className="reference-actions"><button onClick={choose}>选择参考</button><button disabled={!file||file.temporary||recording} title="将当前文件设为参考 B" onClick={()=>file&&act('reference.set',{takeId:file.takeId,role:file.role,...(file.regionId?{regionId:file.regionId}:{}),...(file.exportId?{exportId:file.exportId}:{})})}>当前文件 → B</button><label hidden={!complete} title="只衰减到较安静素材，并保留至少 1 dBTP 余量；不改变统计与导出"><input type="checkbox" disabled={recording||!value?.compatible} checked={value?.match?.enabled===true} onChange={e=>act('reference.match',{enabled:e.target.checked})}/>等响度回听</label><button disabled={!value?.b&&!value?.pending} onClick={()=>act('reference.clear')}>清除参考</button></div>
  {value?.match?.enabled&&<small role="status">{value.match.status==='ready'?'回听衰减 A '+value.match.aDb.toFixed(2)+' / B '+value.match.bDb.toFixed(2)+' dB · 目标 '+value.match.targetLufs!.toFixed(2)+' LUFS · TP ≤ −1 dBTP':value.match.reason}</small>}
  <div className="reference-statistics" hidden={!complete}>{([['integrated','I','LUFS','integratedToCursor'],['truePeak','TP','dBTP','maxTruePeak'],['lra','LRA','LU','loudnessRange']] as const).map(([key,label,unit,field])=><section key={key}><span>{label} <small>{unit}</small></span><div><i>A</i> {metric(summary('a')?.[field])} <i>B</i> {metric(summary('b')?.[field])}</div><small title={value?.deltas?.[key].reason}>A − B <b>{value?.deltas?.[key].status==='ready'?value.deltas[key].value!.toFixed(2):'—'}</b> {value?.deltas?.[key].unit|| (key==='truePeak'?'dB':'LU')}</small></section>)}</div>
  <details className="reference-ranges" hidden={!complete}><summary>对齐与比较范围 · 独立统计</summary><div className="reference-actions"><label><input type="checkbox" checked={value?.linked!==false} onChange={e=>configure(e.target.checked)}/>游标联动</label><label title="B 时间 = A 时间 + 偏移">B 偏移<input aria-label="参考偏移秒" type="number" step=".001" value={offset} onChange={e=>setOffset(e.target.value)} onBlur={()=>configure()}/>s</label><button disabled={!value?.a||!value.b} onClick={()=>{const a=value!.a!,b=value!.b!,ns=(BigInt(b.range.startFrame)*1000000000n+BigInt(Math.floor(b.sampleRate/2)))/BigInt(b.sampleRate)-(BigInt(a.range.startFrame)*1000000000n+BigInt(Math.floor(a.sampleRate/2)))/BigInt(a.sampleRate);const text=String(Number(ns)/1e9);setOffset(text);configure(true,text)}}>起点对齐</button></div>{(['a','b'] as const).map(slot=>value?.[slot]&&<RangeEditor key={slot} peer={value[slot]!} slot={slot} apply={(slot,startFrame,endFrame)=>act('reference.range',{slot,startFrame,endFrame})}/>)}{file?.selection&&value?.active&&<button onClick={()=>act('reference.range',{slot:value.active,startFrame:file.selection!.startFrame,endFrame:file.selection!.endFrame})}>使用当前选区</button>}</details>
  {!complete&&<p className="reference-note" role="status">{value?.pending?'正在准备参考：'+value.pending:'请选择参考素材 B'}</p>}
  <div className="reference-spectrum" hidden={!complete}><div className="reference-legend"><span>A ━</span><span>B ┄</span><small>平均频谱 · {settings.averageMs} ms · dBFS · 频率 Hz</small></div><canvas ref={canvas} aria-label="A/B 参考频谱对照" onMouseLeave={()=>setHoverHz(null)} onMouseMove={e=>{if(current?.phase!=='ready')return;const r=e.currentTarget.getBoundingClientRect(),fraction=Math.max(0,Math.min(1,(e.clientX-r.left-42)/(r.width-54))),hz=settings.minFrequency*(settings.maxFrequency/settings.minFrequency)**fraction;setHoverHz(hz)}}/><small className="reference-times">{hover||current?.phase==='ready'?[current?.phase==='ready'&&!hover&&current.a&&'A '+(Number(current.a.positionFrame)/current.a.sampleRate).toFixed(3)+' s / Δf '+current.a.binHz.toFixed(2)+' Hz'+(current.a.partial?' · 平均窗未满':''),current?.phase==='ready'&&!hover&&current.b&&'B '+(Number(current.b.positionFrame)/current.b.sampleRate).toFixed(3)+' s / Δf '+current.b.binHz.toFixed(2)+' Hz'+(current.b.partial?' · 平均窗未满':''),hover].filter(Boolean).join(' · '):status}</small></div>
  {(error||value?.error||current?.phase==='error')&&<div className="reference-error" role="status">{error||userError(value?.error||current?.error)}<button onClick={()=>act('reference.retry')}>重试</button></div>}
  {status&&current?.phase==='ready'&&<small className="reference-note">{status}</small>}
 </div>
}
