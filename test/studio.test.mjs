import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'

test('Web • 32 skill, video demo, dựng nháp và lưu MP4', {timeout:120000},async t=>{
  const dir=fs.mkdtempSync(join(tmpdir(),'cutflow-test-'))
  const origin='http://127.0.0.1:'+(20000+Math.floor(Math.random()*30000))
  const server=spawn(process.execPath,['start.mjs'],{env:{...process.env,CUTFLOW_NO_OPEN:'1',CUTFLOW_PROJECTS:join(dir,'projects'),CUTFLOW_PORT:origin.split(':').at(-1)},stdio:['ignore','pipe','inherit']})
  t.after(async()=>{
    if(server.exitCode===null){const end=once(server,'exit');server.kill();await end}
    fs.rmSync(dir,{recursive:true,force:true})
  })
  for await(const output of server.stdout.iterator({destroyOnReturn:false}))if(output.toString().includes(origin))break
  const html=await (await fetch(origin)).text()
  const token=html.match(/name="cutflow-token" content="([^"]+)"/)[1]
  const post=async(action,body={},upload=false)=>{
    const headers={origin,'x-cutflow-token':token,...(upload?{'x-cutflow-ext':'mp4'}:{'content-type':'application/json'})}
    const response=await fetch(origin+(upload?'/upload':'/api'),{method:'POST',headers,body:upload?body:JSON.stringify({action,...body})})
    const json=await response.json()
    assert.ok(response.ok,json.error)
    return json.result
  }
  assert.equal((await fetch(origin+'/api',{method:'POST'})).status,403)
  const window={}
  runInNewContext(await (await fetch(origin+'/studio/templates.js')).text(),{window})
  assert.equal(new Set(window.cutflowTemplates.map(s=>s.id)).size,32)
  for(const item of window.cutflowTemplates){
    const path=await post('sync',{config:{name:'Thử mẫu',skill:item.id,templateSource:item.imported?'library':'builtin'}})
    const {skillGuide}=JSON.parse(fs.readFileSync(join(path,'cutflow.json')))
    assert.ok(skillGuide&&fs.existsSync(skillGuide),item.id)
    if(item.reference)continue
    for(const file of [item.video,item.poster]){
      const response=await fetch(origin+'/'+file,{method:'HEAD'})
      assert.equal(response.status,200,file)
      assert.ok(Number(response.headers.get('content-length'))>0)
    }
  }
  const source=await post('',fs.readFileSync('web-app-mockup/studio/sample.mp4'),true)
  const response=await fetch(origin+'/events/'+token,{signal:AbortSignal.timeout(45000)})
  await post('draft',{manual:true,config:{name:'Test'},source,music:'',options:{start:0,end:1,quality:720}})
  let buffer='',url
  for await(const chunk of response.body){
    buffer+=Buffer.from(chunk).toString()
    const lines=buffer.split('\n')
    buffer=lines.pop()
    for(const line of lines.filter(x=>x.startsWith('data: '))){
      const {event,value}=JSON.parse(line.slice(6))
      if(event!=='render')continue
      assert.notEqual(value.state,'error',value.message)
      if(value.state==='done')url=value.url
    }
    if(url)break
  }
  assert.ok(url)
  await post('saveDraft',{url})
  const [movie]=await post('library')
  assert.ok(movie.bytes>0)
  const file=await post('path',{value:'@library:'+movie.id})
  const info=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height:format=duration','-of','json',file]))
  assert.equal(info.streams[0].width,720)
  assert.equal(info.streams[0].height,1280)
  assert.ok(Math.abs(Number(info.format.duration)-1)<0.12)
  const preview=await post('preview',{id:movie.id})
  assert.ok(preview.poster)
})
