function driveFile(value){return driveLink(value,false)}
function driveFolder(value){return driveLink(value,true)}
function driveLink(value,folder){
  if(typeof value!=='string')return
  let text=value.trim()
  if(/^\/?file\/(?:u\/\d+\/)?d\//.test(text))text='https://drive.google.com/'+text.replace(/^\//,'')
  if(/^drive\.google\.com\//i.test(text))text='https://'+text
  let u
  try{u=new URL(text)}catch{return}
  if(!['http:','https:'].includes(u.protocol)||u.port||u.username||u.password)return
  let id
  if(folder){
    if(u.hostname!=='drive.google.com')return
    id=u.pathname.match(/^\/drive\/(?:mobile\/|u\/\d+\/)?folders\/([\w-]+)\/?$/)?.[1]
  }else if(u.hostname==='drive.google.com'){
    id=u.pathname.match(/^\/file\/(?:u\/\d+\/)?d\/([\w-]+)(?:\/(?:view|preview|edit))?\/?$/)?.[1]
    if(/^\/(open|uc)\/?$/.test(u.pathname))id=u.searchParams.get('id')
  }else if(u.hostname==='drive.usercontent.google.com'&&u.pathname==='/download')id=u.searchParams.get('id')
  if(!id||!/^[-\w]{10,150}$/.test(id))return
  const resource=u.searchParams.get('resourcekey')
  if(resource&&!/^[\w-]{1,200}$/.test(resource))return
  const path=folder?'drive/folders/'+id:'file/d/'+id+'/view'
  return 'https://drive.google.com/'+path+(resource?'?resourcekey='+resource:'')
}
if(typeof module!=='undefined')module.exports=Object.assign(driveFile,{driveFolder})

function driveImport(input,button,status,error,attach,local){
  let job
  const label=button.getAttribute('aria-label')||'Thêm video Google Drive'
  function reset(){
    job=null
    input.readOnly=false
    button.lastChild.textContent='Thêm'
    button.setAttribute('aria-label',label)
    const icon=button.querySelector('svg')
    icon?.removeAttribute('hidden')
    status.hidden=true
  }
  function cancel(){
    if(!job)return
    job.abort()
    reset()
  }
  async function start(){
    const url=driveFile(input.value)
    if(!url||job)return
    job=new AbortController()
    const {signal}=job
    error.hidden=true
    input.readOnly=true
    button.lastChild.textContent='Hủy'
    button.setAttribute('aria-label','Hủy tải Google Drive')
    const icon=button.querySelector('svg')
    icon?.setAttribute('hidden','')
    status.hidden=false
    status.textContent='Đang tải video từ Google Drive…'
    try{
      if(!local?.driveVideo)throw Error('Hãy mở CutFlow trên web local để thêm tệp Google Drive.')
      const item=await local.driveVideo(url,signal,(loaded,total)=>{
        if(signal.aborted)return
        status.textContent='Đang tải từ Google Drive · '+(total?Math.floor(100*loaded/total)+'%':'')+' ('+Math.ceil(loaded/1048576)+' MB)'
      })
      if(signal.aborted)return
      reset()
      attach(item)
    }catch(e){
      if(signal.aborted)return
      reset()
      error.textContent=e.message
      error.hidden=false
    }
  }
  return {cancel,start,get busy(){return !!job}}
}
