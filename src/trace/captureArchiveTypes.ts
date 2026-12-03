import type {ReviewMarker} from './markerStore'
import type {ReportEvent,ReportSource} from './reportTypes'
import type {FileLoudnessPoint} from './analysisTypes'
import type {AssetFormat} from './assetFormat'

export type CaptureMode = 'audio' | 'analysis'
export type CaptureRange = {startFrame:string;endFrame:string}
export type CaptureView = {positionFrame:string;window:CaptureRange;selection:CaptureRange|null}
export type CaptureSpectrum = {fftSize:number;hop:number;firstFrame:string;columns:number;bins:number;channels:number;window:'periodic-hann';unit:'dBFS'}
export type CaptureManifest = {
 product:'TraceCapture'; version:1; appVersion:string; createdAt:string; mode:CaptureMode
 source:{label:string;sampleRate:number;channels:number;frames:string;format?:AssetFormat;origin?:ReportSource['origin'];integrity:ReportSource['integrity'];pcmSha256:string[];mediaIdentity?:string}
 scope:CaptureRange; view:CaptureView; markers:ReviewMarker[]
 audio?:{count:number;range?:CaptureRange}
 spectrum?:CaptureSpectrum
 files:Record<string,{bytes:number;sha256:string}>
}
export type CaptureSlice = {first:number;columns:number;values:Float32Array;statuses:Uint8Array}
export type CapturePreview = {
 manifest:CaptureManifest
 waveform:Array<{startFrame:string;endFrame:string;min:number[];max:number[];flags:number}>
 loudness:FileLoudnessPoint[]
 events:ReportEvent[]
 summary:{integrated:number|null;lra:number|null;truePeak:number|null;events:number}
}

export const captureExtension = 'tracecapture'
export const capturePageColumns = 256
export const captureReportFiles = ['summary.csv','history.csv','events.csv'] as const
export const captureTableFiles = [...captureReportFiles,'waveform.csv'] as const
export const captureAudioName = (index:number) => 'audio/part-'+String(index).padStart(4,'0')+'.wav'
export const captureSpectrumName = (channel:number) => 'spectrogram/channel-'+channel+'.bin'
