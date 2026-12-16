import fs from 'node:fs'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {join,basename,dirname} from 'node:path'
import {randomUUID} from 'node:crypto'

const probe=promisify(execFile)
const canonical=path=>path.normalize().replace(/^\/private\/(tmp|var)\//,'/$1/')
const direct=path=>canonical(fs.realpathSync(path))===canonical(path)

export function manualDraft(path,token,media){
  if(basename(dirname(path))!=='drafts'||!direct(path))throw Error('Không tìm thấy bản nháp trong dự án.')
  const url='/media/'+token+'/'+randomUUID()+'.mp4'
  media.set(url,path)
  return {url,save(){
    const renders=join(dirname(dirname(path)),'renders')
    if(!direct(renders)||!direct(path))throw Error('Vị trí lưu video đã thay đổi.')
    const name=basename(path).normalize().replace(/^Bản nháp/u,'Bản chỉnh sửa')
    fs.copyFileSync(path,join(renders,name),fs.constants.COPYFILE_EXCL|fs.constants.COPYFILE_FICLONE)
    return name
  }}
}

export function watchProject(project,config,session,folder,media){
  const preview=config.previewFile
  if(!/^previews\/[a-f0-9-]{36}\.mp4$/.test(preview))return
  const root=fs.realpathSync(project)
  fs.mkdirSync(join(root,'previews'),{recursive:true})
  const before=new Map()
  function candidates(){
    const renders=join(root,'renders')
    const list=[]
    function add(file,final){
      try{
        const path=join(root,file)
        const stat=fs.lstatSync(path)
        if(!stat.isFile()||!stat.size||!direct(path))return
        const stamp=[file,stat.ino,stat.size,stat.mtimeMs].join(':')
        if(before.get(file)!==stamp)list.push({path,file,stamp,final,time:stat.ctimeMs})
      }catch{}
    }
    if(config.outputFile){
      if(/^renders\/[\w-]+\.mp4$/.test(config.outputFile))add(config.outputFile,true)
    }else if(fs.existsSync(renders)&&direct(renders)){
      for(const name of fs.readdirSync(renders)){
        if(/^[^.].*\.mp4$/i.test(name)&&!name.normalize().startsWith('Bản chỉnh sửa '))add('renders/'+name,true)
      }
    }
    add(preview,false)
    for(const file of ['job/out/preview.mp4','job/out/test.mp4','out/preview.mp4'])add(file,false)
    return list.sort((a,b)=>b.final-a.final||b.time-a.time)
  }
  for(const {file,stamp} of candidates())before.set(file,stamp)
  let current
  return async id=>{
    if(id!==preview)return null
    for(const item of candidates()){
      if(current?.stamp===item.stamp)return current
      const ready=await snapshot(item)
      if(ready)return ready
    }
    return null
  }
  async function snapshot(item){
    // Keep the player on a stable snapshot while the renderer replaces its working file.
    const key=randomUUID()+'.mp4', copy=join(folder,key)
    try{
      const {stdout}=await probe('ffprobe',['-v','error','-protocol_whitelist','file','-f','mov',
        '-select_streams','v:0','-show_entries','stream=width,height:format=duration','-of','json',item.path],{timeout:4500})
      const {streams,format}=JSON.parse(stdout)
      const frame=streams?.[0]
      if(!(format?.duration>0&&frame?.width>0&&frame.height>0)||!direct(item.path))return null
      await fs.promises.copyFile(item.path,copy,fs.constants.COPYFILE_EXCL|fs.constants.COPYFILE_FICLONE)
      if(!candidates().some(candidate=>candidate.stamp===item.stamp)){fs.unlinkSync(copy);return null}
      await session.call({action:'register',key})
      const url='/media/'+session.token+'/'+key
      media.set(url,copy)
      current={stamp:item.stamp,url,key,wide:frame.width>frame.height,final:item.final,duration:Number(format.duration)}
      return current
    }catch{
      fs.rmSync(copy,{force:true})
      return null
    }
  }
}
