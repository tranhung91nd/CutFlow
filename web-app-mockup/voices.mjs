import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { resolve } from 'node:path'

export function omniVoices(){
  const root=resolve(homedir(),'Documents/CutFlow/OmniVoice')
  const cli=resolve(root,'tools/omnivoice/.venv/bin/omnivoice-infer')
  const model=resolve(root,'voice/models/OmniVoice')
  const voices=new Map()
  if(!existsSync(cli)||!existsSync(model))return voices
  const text=path=>existsSync(path)?readFileSync(path,'utf8').trim():''
  const json=path=>{try{return JSON.parse(text(path))}catch{return null}}
  function add(id,name,preview,refAudio,refText,note=''){
    if(!refText||![preview,refAudio].every(path=>existsSync(path)))return
    note=[note,'Tài liệu OmniVoice trên máy ghi CC BY-NC. Kiểm tra quyền dùng cho quảng cáo.'].filter(Boolean).join(' ')
    voices.set('omni-'+id,{name,preview,note,profile:{engine:'OmniVoice',cli,model,refAudio,refText,note}})
  }
  const profiles=json(resolve(root,'voices.json'))
  if(Array.isArray(profiles))for(const p of profiles){
    if(!p?.name||!p.audio||!p.text||!/^[a-z0-9-]+$/.test(p.id||''))continue
    add(p.id,p.name,resolve(root,p.preview||p.audio),resolve(root,p.audio),p.text,p.note)
  }
  return voices
}
