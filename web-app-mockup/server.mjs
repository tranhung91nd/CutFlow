import {portableBridge} from './portable.mjs'
import http from 'node:http'
import fs from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join, extname, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn, execFile, execFileSync } from 'node:child_process'
import { promisify } from 'node:util'
import { randomUUID } from 'node:crypto'
import { createInterface } from 'node:readline'
import { pipeline } from 'node:stream/promises'
import { createChat } from './chat.mjs'
import { manualDraft, watchProject } from './preview.mjs'
import { fetchTour } from './tour.mjs'
import { omniVoices } from './voices.mjs'
import { transcribe } from './speech.mjs'
import { downloadDriveVideo } from './drive.mjs'
import { aiTools, openLogin } from './ai-tools.mjs'

process.chdir(dirname(fileURLToPath(import.meta.url)))
const port = Number(process.env.CUTFLOW_PORT || 5175)
const host = '127.0.0.1:'+port
const root = fs.mkdtempSync(join(tmpdir(), 'cutflow-web-'))
const worker = join(root, 'cutflow-worker')
const sessions = new Map()
const media = new Map()
const voices = omniVoices()
const storageFile=join(process.cwd(),'../.cutflow-storage')
let projectsRoot=join(homedir(),'Documents','CutFlow','CutFlow Projects')
if(fs.existsSync(storageFile))projectsRoot=fs.readFileSync(storageFile,'utf8').trim()||projectsRoot
if(process.env.CUTFLOW_PROJECTS)projectsRoot=process.env.CUTFLOW_PROJECTS
fs.mkdirSync(projectsRoot,{recursive:true,mode:0o700})
const types = {'.js':'text/javascript', '.css':'text/css', '.woff2':'font/woff2', '.webp':'image/webp', '.wav':'audio/wav',
  '.mp4':'video/mp4', '.m4v':'video/mp4', '.webm':'video/webm', '.mov':'video/quicktime', '.mp3':'audio/mpeg'}
const actions = new Set(['voices','library','sources','importSource','storage','chooseStorage','pause','resume','preview','movie','reveal','playNative','path','project','sync','edits',
  'draft','saveDraft','livePreview','cancel','start','stop','keys','resize','writeAd','readTour','transcribe','driveVideo','chatSend','chatStop','chatReply','chatSteer','aiTools','aiLogin'])
const portable=process.env.CUTFLOW_PORTABLE==='1' || process.platform!=='darwin'
const sources = fs.readdirSync('native').filter(n=>n.endsWith('.swift')).map(n=>'native/'+n)
if(!portable)execFileSync('/usr/bin/swiftc',['-D','WEB_BRIDGE','-swift-version','5',...sources,'-o',worker],{stdio:'inherit'})

function publish(session,msg){
  const event='data: '+JSON.stringify(msg)+'\n\n'
  if(session.events)session.events.write(event)
  else if(session.queue.length<512)session.queue.push(event)
}

function connect(session) {
  const folder=join(root,session.token)
  session.beginPreview=(cwd,config)=>{session.preview=watchProject(cwd,config,session,folder,media)}
  fs.mkdirSync(folder,{recursive:true,mode:0o700})
  if(portable){
    session.proc={}
    const bridge=portableBridge(folder,session,media,msg=>publish(session,msg))
    session.call=data=>bridge({...data,projectsRoot})
    return
  }
  const proc=spawn(worker,[],{env:{...process.env,CUTFLOW_UPLOADS:folder},stdio:['pipe','pipe','inherit']})
  let seq=0
  const waiting=new Map()
  const closed=()=>{
    for(const job of waiting.values()) job.reject(Error('Mất kết nối. Hãy tải lại trang.'))
    waiting.clear()
    session.proc=null
    session.events?.write('data: {"event":"exit","value":1}\n\n')
  }
  proc.once('exit',closed)
  proc.stdin.on('error',closed)
  createInterface({input:proc.stdout}).on('line',line=>{
    let msg
    try{ msg=JSON.parse(line) }catch{ return }
    if(msg.event==='render'&&msg.value.state==='done'&&session.manual){
      try{
        session.draft=manualDraft(msg.value.path,session.token,media)
        msg.value.url=session.draft.url
      }catch(e){msg.value={state:'error',message:e.message}}
    }
    if(msg.event)return publish(session,msg)
    const job=waiting.get(msg.id)
    if(!job)return
    waiting.delete(msg.id)
    if(msg.error)job.reject(Error(msg.error))
    else job.resolve(msg.result)
  })
  session.proc=proc
  session.call=data=>new Promise((resolve,reject)=>{
    if(data.config){
      const cfg=data.config
      cfg.voiceProfile=voices.get(cfg.voiceId)?.profile
      if(cfg.videoSearch){
        cfg.videoSearch.rank=join(process.cwd(),'search-sources.py')
        cfg.videoSearch.scan=join(process.cwd(),'check-overlay.swift')
        cfg.videoSearch.verify=join(process.cwd(),'../video-editing-skills/skills/2-video-du-lich/du-lich-1-vang-navy/scripts/screen_text.py')
      }
    }
    const id=++seq
    waiting.set(id,{resolve,reject})
    proc.stdin.write(JSON.stringify({id,data:{...data,projectsRoot}})+'\n')
  })
}

function stream(req,res,path){
  const stat=fs.statSync(path)
  if(!stat.isFile() || !stat.size){res.writeHead(404).end();return}
  const size=stat.size
  res.setHeader('Content-Type',types[extname(path).toLowerCase()]||'application/octet-stream')
  res.setHeader('Accept-Ranges','bytes')
  let start=0, end=size-1
  if(req.headers.range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
    if(match){
      start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))
      if(match[1]&&match[2])end=Math.min(end,Number(match[2]))
    }
    if(!match||start>end){res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return}
    res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
    res.statusCode=206
  }
  res.setHeader('Content-Length',end-start+1)
  if(req.method==='HEAD'){res.end();return}
  const file=fs.createReadStream(path,{start,end})
  res.on('close',()=>file.destroy())
  file.on('error',()=>res.destroy()).pipe(res)
}

export const server=http.createServer(async(req,res)=>{
  const deny=code=>res.writeHead(code).end()
  const json=(status,obj)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(obj))
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('X-Frame-Options','DENY')
  if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=='http://'+host))return deny(403)
  const url=req.url.split('?')[0]
  try{
    if(req.method==='GET'||req.method==='HEAD'){
      if(url==='/'||url==='/chon-mau.html'){
        const token=randomUUID()
        sessions.set(token,{token,queue:[],last:Date.now()})
        const html=fs.readFileSync('chon-mau.html','utf8').replace('<head>','<head><meta name="cutflow-token" content="'+token+'"><meta name="cutflow-chat" content="1"><meta name="cutflow-gemini" content="1"><meta name="cutflow-live" content="1"><script src="/studio/web.js"></script>')
        res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' https: http: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
        return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
      }
      if(/^\/studio\/(vendor\/)?[a-zA-Z0-9_.-]+$/.test(url)&&types[extname(url)])return stream(req,res,url.slice(1))
      if(media.has(url))return stream(req,res,media.get(url))
      if(url.startsWith('/events/')){
        const s=sessions.get(url.slice(8))
        if(!s)return deny(403)
        s.events?.end()
        s.events=res
        res.writeHead(200,{'Content-Type':'text/event-stream','Connection':'keep-alive'})
        res.write(': ready\n\n'+s.queue.join(''))
        s.queue=[]
        res.on('close',()=>{if(s.events===res){s.events=null;s.last=Date.now()}})
        return
      }
      return deny(404)
    }
    const s=sessions.get(req.headers['x-cutflow-token'])
    if(req.method!=='POST'||!s||req.headers.origin!=='http://'+host)return deny(403)
    s.last=Date.now()
    if(!s.proc)connect(s)
    if(url==='/attachment'){
      const name=decodeURIComponent(req.headers['x-cutflow-name']||'')
      const ext=extname(name).toLowerCase()
      const image=/^\.(png|jpe?g|webp|gif)$/.test(ext)
      if(!image&&!/^\.(txt|md|srt|vtt|pdf|csv|json|docx|xlsx)$/.test(ext))
        return json(400,{error:'Hãy chọn ảnh hoặc tài liệu. Thêm video và nhạc ở phần thiết lập.'})
      const limit=image?5:20
      const size=Number(req.headers['content-length'])
      if(!size||size>limit*1024*1024)return json(400,{error:'Tệp trống hoặc vượt quá '+limit+' MB.'})
      const key=randomUUID()+ext
      const path=join(root,s.token,key)
      await pipeline(req,fs.createWriteStream(path,{flags:'wx',mode:0o600}))
      s.attachments??=new Map()
      s.attachments.set(key,{name,path,image})
      return json(200,{result:key})
    }
    if(url==='/tour-file'){
      const name=decodeURIComponent(req.headers['x-cutflow-name']||'')
      const ext=extname(name).toLowerCase()
      if(!/^\.(pdf|docx?|rtf|txt|md)$/.test(ext))return json(400,{error:'Hãy chọn tệp PDF, Word (.docx, .doc), RTF hoặc TXT.'})
      const size=Number(req.headers['content-length'])
      if(!size||size>12*1024*1024)return json(400,{error:'Tệp trống hoặc vượt quá 12 MB.'})
      const chunks=[]
      let read=0
      for await(const chunk of req){read+=chunk.length;if(read>size)return deny(413);chunks.push(chunk)}
      const data=Buffer.concat(chunks)
      let content
      if(ext==='.pdf'){
        if(portable)throw Error('Đọc PDF cần bản Mac. Hãy dán nội dung tour bên dưới.')
        content=await s.call({action:'tourPDF',content:data.toString('base64')})
      }else if(ext==='.txt'||ext==='.md')content=data.toString('utf8')
      else{
        if(process.platform!=='darwin')throw Error('Đọc tệp Word cần macOS. Hãy lưu thành PDF hoặc dán nội dung tour.')
        const path=join(root,s.token,randomUUID()+ext)
        fs.writeFileSync(path,data,{mode:0o600})
        try{content=(await promisify(execFile)('/usr/bin/textutil',['-convert','txt','-stdout',path],{maxBuffer:8*1024*1024})).stdout}
        catch{throw Error('Không đọc được tệp Word này. Hãy lưu thành PDF hoặc dán nội dung tour.')}
        finally{fs.rmSync(path,{force:true})}
      }
      return json(200,{result:{kind:'text',content}})
    }
    if(url==='/upload'){
      const ext=req.headers['x-cutflow-ext']||''
      if(!/^(mp4|mov|m4v|webm|avi|mkv|mp3|m4a|aac|wav|ogg|flac|aif|aiff|opus)$/.test(ext))return json(400,{error:'Định dạng tệp chưa hỗ trợ.'})
      const key=randomUUID()+'.'+ext
      const path=join(root,s.token,key)
      try{
        await pipeline(req,fs.createWriteStream(path,{flags:'wx',mode:0o600}))
        await s.call({action:'register',key})
        return json(200,{result:key})
      }catch(e){fs.rmSync(path,{force:true});throw e}
    }
    if(url!=='/api'||!req.headers['content-type']?.startsWith('application/json'))return deny(400)
    let raw=''
    req.setEncoding('utf8')
    for await(const chunk of req){raw+=chunk;if(raw.length>1048576)return deny(413)}
    const data=JSON.parse(raw)
    if(!actions.has(data.action))return deny(400)
    if(data.action==='storage')return json(200,{result:projectsRoot})
    if(data.action==='aiTools')return json(200,{result:await aiTools()})
    if(data.action==='aiLogin')return json(200,{result:await openLogin(data.id)})
    if(data.action==='livePreview')return json(200,{result:await s.preview?.(data.file)||null})
    if(data.action==='draft')s.manual=data.manual===true
    if(data.action==='saveDraft'){
      if(!s.draft||s.draft.url!==data.url)throw Error('Hãy chọn bản nháp mới nhất.')
      const result=s.draft.save()
      s.draft=null
      return json(200,{result})
    }
    if(data.action==='chooseStorage'){
      if(portable)throw Error('Trong chế độ đa nền tảng, đặt biến CUTFLOW_PROJECTS rồi mở lại CutFlow.')
      const script='try\nreturn POSIX path of (choose folder with prompt "Chọn nơi lưu thư mục CutFlow Projects")\non error number -128\nreturn ""\nend try'
      const {stdout}=await promisify(execFile)('/usr/bin/osascript',['-e',script])
      const folder=stdout.trim()
      if(folder){
        const selected=basename(folder)==='CutFlow Projects'?join(folder):join(folder,'CutFlow Projects')
        fs.accessSync(folder,fs.constants.W_OK)
        fs.writeFileSync(storageFile,selected,{mode:0o600})
        projectsRoot=selected
      }
      return json(200,{result:projectsRoot})
    }
    if(data.action==='driveVideo'){
      const job=new AbortController()
      res.once('close',()=>job.abort())
      const folder=join(root,s.token)
      const video=await downloadDriveVideo(data.url,folder,job.signal,(loaded,total)=>{
        publish(s,{event:'driveProgress',value:{request:data.request,loaded,total}})
      })
      const path=join(folder,video.key)
      try{
        job.signal.throwIfAborted()
        await s.call({action:'register',key:video.key})
        video.url='/media/'+s.token+'/'+video.key
        media.set(video.url,path)
        return json(200,{result:video})
      }catch(e){fs.rmSync(path,{force:true});throw e}
    }
    if(data.action==='transcribe'){
      if(portable)throw Error('Chép lời MLX cần bản Mac Apple Silicon. Bạn có thể nhập lời thoại thủ công.')
      if(!data.source||data.source==='@sample')return deny(400)
      const source=await s.call({action:'path',value:data.source})
      if(res.destroyed)return
      s.speech?.abort()
      const job=s.speech=new AbortController()
      res.once('close',()=>job.abort())
      return json(200,{result:await transcribe(source,job.signal)})
    }
    if(data.action==='voices'){
      const result=Array.from(voices,([id,v])=>{
        const preview='/media/'+s.token+'/'+id+'.wav'
        media.set(preview,v.preview)
        return {id,preview,name:v.name,note:v.note}
      })
      return json(200,{result})
    }
    if(data.action==='readTour'){
      const result=await fetchTour(data.url)
      if(result.kind==='pdf'){
        const content=await s.call({action:'tourPDF',content:result.content})
        return json(200,{result:{kind:'text',content}})
      }
      return json(200,{result})
    }
    if(data.action.startsWith('chat')){
      s.chat??=createChat(value=>publish(s,{event:'chat',value}))
      const action={chatSend:'send',chatReply:'reply',chatStop:'stop',chatSteer:'steer'}[data.action]
      return json(200,{result:await s.chat[action](data,s)})
    }
    let result=await s.call(data)
    if(data.action==='movie'){
      const path=fileURLToPath(result)
      const key='/media/'+s.token+'/'+data.id
      media.set(key,path)
      result=key
    }
    json(200,{result})
  }catch(e){
    if(res.headersSent||res.destroyed)return
    if(e.code==='ENOENT')return deny(404)
    json(400,{error:e.message})
  }
})

setInterval(()=>{
  for(const [key,s] of sessions){
    if(s.events)s.events.write(': keep-alive\n\n')
    else if(Date.now()-s.last>1800000){
      s.chat?.close()
      s.proc?.stdin?.end();s.abortRender?.()
      sessions.delete(key)
      for(const k of media.keys())if(k.startsWith('/media/'+key+'/'))media.delete(k)
      fs.rmSync(join(root,key),{recursive:true,force:true})
    }
  }
},20000).unref()
function stop(){
  for(const s of sessions.values()){s.speech?.abort();s.chat?.close();s.events?.end();s.proc?.stdin?.end();s.abortRender?.()}
  server.close()
  server.closeAllConnections()
}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
process.on('exit',()=>fs.rmSync(root,{recursive:true,force:true}))
server.on('error',err=>{
  console.error(err.code==='EADDRINUSE'?'Cổng đang bận. Mở http://'+host+' nếu CutFlow đã chạy, hoặc đổi CUTFLOW_PORT.':err.message)
  fs.rmSync(root,{recursive:true,force:true})
  process.exit(1)
})
server.listen(port,'127.0.0.1',()=>console.log('CutFlow http://'+host+'/'))
