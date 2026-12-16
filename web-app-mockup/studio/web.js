function cutflowSession(token,events){
  let stream,keepAlive
  const downloads=new Map()
  function listen(on){
    if(on&&!stream){
      // Keep idle projects alive without holding a browser connection per editor.
      keepAlive??=setInterval(()=>{if(!stream)rpc({action:'storage'}).catch(()=>{})},15*60*1000)
      stream=new EventSource('/events/'+token)
      stream.onmessage=receive
    }else if(!on&&stream){
      stream.close()
      stream=null
    }
  }
  function receive(message){
    const {event,value}=JSON.parse(message.data)
    if(event==='data')events.cutTerminalData?.(value)
    if(event==='exit')events.cutTerminalExit?.(value)
    if(event==='chat')events.cutChatEvent?.(value)
    if(event==='render')events.cutRenderEvent?.(value)
    if(event==='driveProgress')downloads.get(value.request)?.(value.loaded,value.total)
  }
  async function post(path,body,extra,signal){
    const response=await fetch(path,{method:'POST',headers:{'X-Cutflow-Token':token,...extra},body,signal})
    const data=await response.json().catch(()=>({}))
    if(!response.ok)throw Error(data.error||'Không kết nối được CutFlow. Hãy tải lại trang.')
    return data.result
  }
  const rpc=(data,signal)=>post('/api',JSON.stringify(data),{'Content-Type':'application/json'},signal)
  const uploads=new WeakMap()
  let keys=Promise.resolve()
  return {
    events,listen,chat:!!document.querySelector('meta[name="cutflow-chat"]'),live:!!document.querySelector('meta[name="cutflow-live"]'),
    transcribe:(source,signal)=>rpc({action:'transcribe',source},signal),
    driveVideo(url,signal,progress){
      const request=crypto.randomUUID()
      downloads.set(request,progress)
      return rpc({action:'driveVideo',url,request},signal).finally(()=>downloads.delete(request))
    },
    attach:file=>post('/attachment',file,{'X-Cutflow-Name':encodeURIComponent(file.name)}),
    tourFile:file=>post('/tour-file',file,{'X-Cutflow-Name':encodeURIComponent(file.name)}),
    writeAd:{postMessage:data=>rpc({...data,action:'writeAd'})},
    studio:{postMessage(data){
      if(data.action!=='keys')return rpc(data)
      keys=keys.catch(()=>{}).then(()=>rpc(data))
      return keys
    }},
    upload(file){
      if(!uploads.has(file)){
        const ext=file.name.split('.').pop().toLowerCase()
        uploads.set(file,post('/upload',file,{'X-Cutflow-Ext':ext}).catch(e=>{uploads.delete(file);throw e}))
      }
      return uploads.get(file)
    }
  }
}
window.cutflowLocal=cutflowSession(document.querySelector('meta[name="cutflow-token"]').content,window)
window.newCutflowProject=async()=>{
  const response=await fetch('/chon-mau.html',{cache:'no-store'})
  const page=new DOMParser().parseFromString(await response.text(),'text/html')
  const token=page.querySelector('meta[name="cutflow-token"]')?.content
  const root=page.getElementById('cutflow')
  if(!response.ok||!token||!root)throw Error('Không mở được dự án mới.')
  return {root,local:cutflowSession(token,{})}
}
