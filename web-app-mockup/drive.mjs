import { createWriteStream } from 'node:fs'
import { rm,stat } from 'node:fs/promises'
import { join,extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import driveFile from './studio/drive.js'

const accessError='Không tải được video Google Drive. Kiểm tra quyền xem và tải xuống bằng liên kết, hoặc chọn “Tải tệp” để dùng bản trên máy.'
const invalid='Tệp Google Drive không có video đọc được. Hãy chọn tệp video MP4, MOV hoặc WebM.'

export async function downloadDriveVideo(value,folder,signal,progress){
  const link=driveFile(value)
  if(!link)throw Error('Hãy dán link một tệp video Google Drive, không dùng link thư mục.')
  const file=new URL(link)
  const target=new URL('https://drive.usercontent.google.com/download')
  target.searchParams.set('id',file.pathname.split('/')[3])
  target.searchParams.set('export','download')
  target.searchParams.set('confirm','t')
  if(file.search)target.searchParams.set('resourcekey',file.searchParams.get('resourcekey'))
  const response=await fetch(target,{redirect:'manual',signal}).catch(()=>{throw Error(accessError)})
  const type=response.headers.get('content-type')?.split(';')[0]||''
  if(response.status!==200||type.startsWith('text/')||!response.body){
    await response.body?.cancel()
    throw Error(accessError)
  }
  if(type&&!type.startsWith('video/')&&type!=='application/octet-stream'){
    await response.body.cancel()
    throw Error(invalid)
  }
  const header=response.headers.get('content-disposition')||''
  let name=header.match(/filename="([^"]+)"/i)?.[1]||'Video Google Drive'
  const encoded=header.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  if(encoded)try{name=decodeURIComponent(encoded)}catch{}
  const ext=extname(name).toLowerCase()
  const suffix=['.mp4','.mov','.m4v','.webm','.mkv','.avi'].includes(ext)?ext:'.mp4'
  const key=randomUUID()+suffix
  const path=join(folder,key)
  const total=Number(response.headers.get('content-length'))
  let received=0,last=0
  try{
    const stream=Readable.fromWeb(response.body)
    stream.on('data',chunk=>{
      received+=chunk.length
      if(Date.now()-last>400){progress(received,total);last=Date.now()}
    })
    await pipeline(stream,createWriteStream(path,{flags:'wx',mode:0o600}),{signal})
    const {size}=await stat(path)
    if(!size||(total&&size!==total))throw Error('Tệp tải về bị thiếu dữ liệu.')
    const {stdout}=await promisify(execFile)('ffprobe',[
      '-v','error','-protocol_whitelist','file','-format_whitelist','mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi',
      '-select_streams','V:0','-show_entries','stream=codec_name','-of','csv=p=0',path
    ],{signal}).catch(()=>{throw Error(invalid)})
    if(!stdout.trim())throw Error(invalid)
    return {key,name,size}
  }catch(e){
    await rm(path,{force:true})
    if(e.code==='ENOSPC')throw Error('Không đủ dung lượng trên máy để tải video.')
    if(e.message===invalid||e.name==='AbortError')throw e
    throw Error('Tải video Google Drive bị gián đoạn. Hãy thử lại.')
  }
}
