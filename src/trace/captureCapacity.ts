export const captureMaxBytes = 2 * 1024 ** 3

export function checkCaptureSize(bytes:number):void{
 if(!Number.isSafeInteger(bytes)||bytes<0||bytes>captureMaxBytes)throw Error('CAPTURE_TOO_LARGE')
}

export function captureBudget(){
 let bytes=0
 return (additional:number)=>{
  const total=bytes+additional
  checkCaptureSize(total)
  bytes=total
 }
}
