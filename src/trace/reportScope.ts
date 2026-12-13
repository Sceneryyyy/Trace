import type {AnalysisSource} from './analysisService'
type FrameRange=NonNullable<AnalysisSource['range']>

/** Resolve the requested range independently of the cache being checked. */
export function reportPhysicalRange(source:AnalysisSource, selection:FrameRange|undefined,
 analysis:AnalysisSource, cached?:FrameRange):FrameRange|undefined {
 const same=(a?:FrameRange,b?:FrameRange)=>a?.startFrame===b?.startFrame&&a?.endFrame===b?.endFrame
 const offset=BigInt(source.decodeRange?.startFrame??0)
 const expected=selection?{
  startFrame:String(offset+BigInt(selection.startFrame)),
  endFrame:String(offset+BigInt(selection.endFrame))
 }:source.decodeRange
 if(source.takeId!==analysis.takeId||source.role!==analysis.role||
    source.regionId!==analysis.regionId||source.exportId!==analysis.exportId||
    source.mediaIdentity!==analysis.mediaIdentity||source.sampleRate!==analysis.sampleRate||
    source.channelCount!==analysis.channelCount||JSON.stringify(source.sources)!==JSON.stringify(analysis.sources)||
    !same(source.decodeRange,analysis.decodeRange)||!same(selection,analysis.range)||!same(expected,cached))
  throw Error('REPORT_SCOPE_MISMATCH')
 return expected
}
