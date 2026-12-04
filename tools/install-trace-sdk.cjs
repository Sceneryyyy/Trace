// Fetch the pinned Electron SDK without configuring or compiling an addon.
// Verify the release headers before passing a local tarball to node-gyp.
// tar 8 dropped the streamed extract-options form used by node-gyp 13.1.
const fs = require('node:fs')
const path = require('node:path')
const {tmpdir}=require('node:os')
const {createHash}=require('node:crypto')
const {downloadArchive}=require('./release/dependency-sources.cjs')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const {electronSdk:electronVersion,electronSdkWindowsX64:digests}=require('../toolchain.trace.json').native
const archiveFile='node-v'+electronVersion+'-headers.tar.gz'
const archive={archiveFile,archiveUrl:'https://artifacts.electronjs.org/headers/dist/v'+electronVersion+'/'+archiveFile,archiveBytes:digests.headersBytes,archiveSha256:digests.headersSha256}

function sdkPlan(tarball) {
  return {
    executable: process.execPath,
    args: [
      path.join(root, 'node_modules/node-gyp/bin/node-gyp.js'),
      'install',
      '--target=' + electronVersion,
      '--arch=x64',
      '--dist-url=https://electronjs.org/headers',
      '--devdir=' + path.join(root, '.tools/node-gyp'),
      '--ensure',
      ...(tarball?['--tarball='+tarball]:[]),
    ],
    verifiedHeaderArchive: archive,
    sdk: path.join(root, '.tools/node-gyp', electronVersion),
  }
}

async function installSdk() {
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    throw Error('The Trace native engine requires Windows x64. Use --plan to inspect SDK acquisition on another OS.')
  }
  if (require('../node_modules/electron/package.json').version !== electronVersion) {
    throw Error('Verify a new Electron version before changing the Trace native SDK')
  }
  const work=await fs.promises.mkdtemp(path.join(tmpdir(),'trace-electron-sdk-'))
  try{
    const tarball=path.join(work,archiveFile)
    await downloadArchive(archive,tarball)
    const plan=sdkPlan(tarball)
    const result=spawnSync(plan.executable,plan.args,{cwd:root,env:process.env,stdio:'inherit'})
    if(result.error)throw result.error
    if(result.status!==0)throw Error('Electron SDK installation exited '+result.status)
    for (const file of ['include/node/node_api.h','x64/node.lib']) {
      if (!fs.existsSync(path.join(plan.sdk,file))) throw Error('Electron SDK is incomplete: '+file)
    }
    const libSha=createHash('sha256').update(await fs.promises.readFile(path.join(plan.sdk,'x64/node.lib'))).digest('hex')
    if(libSha!==digests.nodeLibSha256)throw Error('ELECTRON_SDK_NODE_LIB_HASH')
  }finally{await fs.promises.rm(work,{recursive:true,force:true})}
  console.log('TRACE_ELECTRON_SDK_READY', electronVersion)
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2)
    if (args.length === 1 && args[0] === '--plan') console.log(JSON.stringify(sdkPlan(), null, 2))
    else if (!args.length) installSdk().catch(error=>{console.error(error.message);process.exitCode=1})
    else throw Error('Usage: install-trace-sdk.cjs [--plan]')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}

module.exports = { sdkPlan }
