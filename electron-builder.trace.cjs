const version=require('./package.json').version
const buildTag=process.env.TRACE_BUILD_TAG||''
if(buildTag&&!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(buildTag))throw Error('Invalid TRACE_BUILD_TAG')
module.exports={
 extends:null,
 appId:'local.trace.audio',
 productName:'Trace',
 electronVersion:'42.11.10',
 electronDist:'node_modules/electron/dist',
 directories:{output:'dist-trace/'+version.replace('0.1.0-','')+(buildTag?'-'+buildTag:''),app:'.tools/trace-package-app'},
 extraMetadata:{name:'trace',version,description:'Trace 声迹 · Audio Recorder & Analyzer',main:'out-trace/main/index.js',author:'Trace contributors',dependencies:{},devDependencies:{}},
 npmRebuild:false,nodeGypRebuild:false,buildDependenciesFromSource:false,asar:true,
 files:['out-trace/**/*','package.json','!node_modules/**'],
 extraFiles:[{from:'docs/28-USER-GUIDE.md',to:'README-Trace.md'},{from:'docs/96-TRACE-CAPTURE.md',to:'96-TRACE-CAPTURE.md'}],
 extraResources:[
  {from:'build/trace-engine/Release/trace_engine.node',to:'native/trace_engine.node'},
  {from:'resources/trace/runtime',to:'native',filter:['*.dll']},
  {from:'.tools/ffmpeg/bin/ffmpeg.exe',to:'ffmpeg/ffmpeg.exe'},
  {from:'.tools/ffmpeg/bin/ffprobe.exe',to:'ffmpeg/ffprobe.exe'},
  {from:'ffmpeg.lock.json',to:'ffmpeg.lock.json'},
  {from:'build/trace-icons/icon.png',to:'icon.png'},
  {from:'resources/trace/licenses',to:'licenses'},
  {from:'THIRD_PARTY_NOTICES.md',to:'THIRD_PARTY_NOTICES.md'}
 ],
 win:{target:[{target:'zip',arch:['x64']}],icon:'build/trace-icons/icon.ico',signAndEditExecutable:false},
 artifactName:'Trace-${version}-Windows-x64.${ext}',
 afterPack:require('./tools/m6/after-pack.cjs'),
 publish:null
}
