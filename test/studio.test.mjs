import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'

test('Web • 32 skill, video demo, tải nguồn và chặn dựng video', {timeout:120000},async t=>{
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
  assert.ok(fs.statSync(await post('path',{value:source})).size>0)
  for(const action of ['draft','saveDraft','livePreview','cancel','start','keys','resize','edits','chatReply']){
    const response=await fetch(origin+'/api',{method:'POST',headers:{origin,'x-cutflow-token':token,'content-type':'application/json'},body:JSON.stringify({action})})
    assert.equal(response.status,400,action)
  }
})
