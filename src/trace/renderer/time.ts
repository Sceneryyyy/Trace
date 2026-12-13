export function timecode(frame = '0', rate = 48000): string {
  const milliseconds = BigInt(frame) * 1000n / BigInt(rate || 48000)
  const seconds = milliseconds / 1000n
  return [seconds / 3600n, seconds / 60n % 60n, seconds % 60n].map(n => String(n).padStart(2, '0')).join(':') + '.' + String(milliseconds % 1000n).padStart(3, '0')
}
export function relativeFrame(frame: string, end: string): number { return Number(BigInt(frame) - BigInt(end)) }

export function timecodeNs(nanoseconds = '0'): string { return timecode((BigInt(nanoseconds)/1000000n).toString(),1000) }

export function selectionTimeLabel(range:{startFrame:string;endFrame:string},rate:number,offsetSeconds=0):string{
 const offset=BigInt(Math.round(offsetSeconds*rate))
 const format=(frame:string)=>timecode(String(offset+BigInt(frame)),rate).replace(/^00:/,'')
 const frames=BigInt(range.endFrame)-BigInt(range.startFrame)
 const detail=frames*100n<BigInt(rate)?' · '+frames+' 帧':''
 return format(range.startFrame)+' – '+format(range.endFrame)+detail
}
