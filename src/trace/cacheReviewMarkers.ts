import {validateMarker,type ReviewMarker} from './markerStore'

export type CacheReviewMarkers={version:1;items:ReviewMarker[]}
const max=(a:bigint,b:bigint)=>a>b?a:b
const min=(a:bigint,b:bigint)=>a<b?a:b

export function validateCacheReviewMarkers(value:CacheReviewMarkers,frames:string):CacheReviewMarkers{
 if(value?.version!==1||!Array.isArray(value.items)||value.items.length>512)throw Error('INVALID_CACHE_MARKERS')
 const items=value.items.map(marker=>validateMarker(marker,frames))
 if(new Set(items.map(marker=>marker.id)).size!==items.length)throw Error('INVALID_CACHE_MARKERS')
 return {version:1,items}
}

export function clipCacheMarkers(items:ReviewMarker[],start:bigint,end:bigint):ReviewMarker[]{
 const clipped:ReviewMarker[]=[]
 for(const marker of items){
  const begin=BigInt(marker.startFrame)
  if(marker.endFrame===null){
   if(begin>=start&&begin<end)clipped.push({...marker,startFrame:String(begin-start)})
  }else{
   const low=max(begin,start),high=min(BigInt(marker.endFrame),end)
   if(low<high)clipped.push({...marker,startFrame:String(low-start),endFrame:String(high-start)})
  }
 }
 return clipped
}

export function mapCacheMarker(marker:ReviewMarker,fromRate:number,toRate:number,toFrames:string):ReviewMarker{
 const from=BigInt(fromRate),to=BigInt(toRate),limit=BigInt(toFrames)
 const round=(frame:string)=>min(limit,(BigInt(frame)*to+from/2n)/from)
 const start=round(marker.startFrame)
 if(marker.endFrame===null)return {...marker,startFrame:String(start)}
 const begin=min(start,limit-1n),end=max(begin+1n,round(marker.endFrame))
 return {...marker,startFrame:String(begin),endFrame:String(end)}
}
