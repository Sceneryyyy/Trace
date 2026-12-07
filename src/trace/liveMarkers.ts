import {randomUUID} from 'node:crypto'
import {validateMarker, type ReviewMarker} from './markerStore'
import type {ReplayInfo} from './playbackService'
import type {NativeMeterSnapshot} from './shared'

type CaptureIdentity = Pick<ReplayInfo, 'sourceId' | 'epochId' | 'measurementEpoch' | 'sampleRate'>
type CaptureRange = CaptureIdentity & {start: bigint; end: bigint}

export function liveMarkerRange(snapshot: NativeMeterSnapshot): CaptureRange | undefined {
 const {replayStartFrame, replayEndFrame} = snapshot.diagnostics
 if (typeof replayStartFrame !== 'string' || typeof replayEndFrame !== 'string' || snapshot.format.sampleRate <= 0) return
 const {sourceId, epochId, measurementEpoch} = snapshot
 return {sourceId, epochId, measurementEpoch, sampleRate:snapshot.format.sampleRate, start:BigInt(replayStartFrame), end:BigInt(replayEndFrame)}
}

function sameCapture(a: CaptureIdentity, b: CaptureIdentity): boolean {
 return a.sourceId === b.sourceId && a.epochId === b.epochId && a.measurementEpoch === b.measurementEpoch && a.sampleRate === b.sampleRate
}

export class LiveMarkers {
 private capture?: CaptureIdentity
 private entries: ReviewMarker[] = []

 sync(range: CaptureRange | undefined): void {
  if (!this.entries.length) return
  if (!range || !this.capture || !sameCapture(this.capture, range)) this.entries = []
  else while (this.entries.length && BigInt(this.entries[0].startFrame) < range.start) this.entries.shift()
 }

 summary() { return {count:this.entries.length, latest:this.entries.at(-1) ?? null, sampleRate:this.capture?.sampleRate ?? 0} }

 add(range: CaptureRange, frame: string, identity: CaptureIdentity): void {
  this.sync(range)
  const position = BigInt(frame)
  if (!sameCapture(range, identity) || position < range.start || position >= range.end) throw Error('LIVE_MARKER_OUTSIDE_CACHE')
  if (this.entries.length >= 512) throw Error('MARKER_LIMIT')
  this.capture = range
  this.entries.push({id:randomUUID(), startFrame:position.toString(), endFrame:null, label:'实时标记', comment:'', createdAt:new Date().toISOString()})
  this.entries.sort((a,b)=>BigInt(a.startFrame)<BigInt(b.startFrame)?-1:BigInt(a.startFrame)>BigInt(b.startFrame)?1:0)
 }

 annotate(range: CaptureRange, id: string, label: string, comment: string): void {
  this.sync(range)
  const index = this.entries.findIndex(marker => marker.id === id)
  if (index < 0) throw Error('LIVE_MARKER_OUTSIDE_CACHE')
  this.entries[index] = validateMarker({...this.entries[index],label,comment}, (range.end-1n).toString())
 }

 freeze(info: ReplayInfo): ReviewMarker[] {
  if (!this.capture || !sameCapture(this.capture, info)) return []
  const start = BigInt(info.captureStartFrame)
  const end = start + BigInt(info.frames)
  return this.entries.flatMap(marker => {
   const frame = BigInt(marker.startFrame)
   return frame >= start && frame < end ? [{...marker,startFrame:(frame-start).toString()}] : []
  })
 }
}
