import {spawn,spawnSync} from 'node:child_process'
import {delimiter,join} from 'node:path'
import {homedir} from 'node:os'
if(Number(process.versions.node.split('.')[0])<22)throw Error('Cần Node.js 22 trở lên. Tải tại https://nodejs.org/')
const mac=process.platform==='darwin'
if(mac)process.env.PATH=[process.env.PATH,join(homedir(),'.local/bin'),'/opt/homebrew/bin','/usr/local/bin','/Applications/Gemini.app/Contents/Helpers'].join(delimiter)
if(!mac||spawnSync('xcrun',['--find','swiftc']).status!==0)process.env.CUTFLOW_PORTABLE='1'
if(process.env.CUTFLOW_PORTABLE==='1')console.log('CutFlow Web · Chế độ đa nền tảng. Dựng nháp cần ffmpeg và ffprobe.')
const {server}=await import('./web-app-mockup/server.mjs')
server.once('listening',()=>{
  if(process.env.CUTFLOW_NO_OPEN==='1')return
  const url='http://127.0.0.1:'+server.address().port+'/'
  const opener=mac?'open':process.platform==='win32'?'explorer.exe':'xdg-open'
  spawn(opener,[url],{stdio:'ignore',detached:true}).on('error',()=>console.log('Mở trình duyệt tại '+url)).unref()
})
