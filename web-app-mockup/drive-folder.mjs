import driveFile from './studio/drive.js'
import {downloadDriveVideo} from './drive.mjs'

async function children(url,signal){
  const response=await fetch(url,{redirect:'error',signal})
  if(!response.ok||!response.headers.get('content-type')?.startsWith('text/html'))throw Error()
  const html=await response.text()
  // Drive embeds the first page of a shared folder as escaped JSON.
  const raw=html.match(/_DRIVE_ivd'\]\s*=\s*'([^']+)'/)?.[1]
  if(!raw)throw Error()
  const [items]=JSON.parse(raw.replace(/\\x([\da-f]{2})/gi,(_,hex)=>String.fromCharCode(parseInt(hex,16))))
  return items||[]
}

async function list(folder){
  const signal=AbortSignal.timeout(30000)
  const pending=[folder],seen=new Set(),videos=[]
  let partial=false
  while(pending.length){
    if(signal.aborted||seen.size>=32){partial=true;break}
    const url=pending.shift(),id=new URL(url).pathname.split('/').pop()
    if(seen.has(id))continue
    seen.add(id)
    let items
    try{items=await children(url,signal)}
    catch{
      if(url===folder)throw Error('Không đọc được thư mục Drive. Kiểm tra quyền xem qua liên kết hoặc chọn video trên máy.')
      partial=true
      continue
    }
    if(items.length>=50)partial=true
    for(const [key,,name,type] of items){
      if(!/^[\w-]{10,150}$/.test(key))continue
      if(type==='application/vnd.google-apps.folder')pending.push('https://drive.google.com/drive/folders/'+key)
      else if(type?.startsWith('video/'))videos.push({name,url:'https://drive.google.com/file/d/'+key+'/view'})
    }
  }
  if(partial)console.error('Chỉ đọc được một phần thư mục Drive. Có thể dùng link thư mục con cụ thể.')
  if(!videos.length)throw Error('Không tìm thấy video trong các thư mục Drive đã đọc.')
  return videos
}

try{
  const link=process.argv[2],folder=driveFile.driveFolder(link)
  const result=folder?await list(folder):await downloadDriveVideo(link,process.cwd(),AbortSignal.timeout(600000),()=>{})
  console.log(JSON.stringify(result))
}catch(e){
  console.error(e.message)
  process.exitCode=1
}
