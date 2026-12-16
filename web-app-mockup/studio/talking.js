window.createTalkingHead=({el,time,video,openDialog,changed,videoLink,showMessage,local,events})=>{
  let segments=[],cuts=[],job
  const dialog=el('transcript'),rows=el('segments')
  const player=el('speech-audio')
  const status=el('speech-status'),retry=el('retry-speech'),edit=el('edit-speech')
  const empty=status.textContent
  let canListen=false
  async function read(key,item){
    job?.abort()
    segments=[]
    cuts=[]
    edit.hidden=retry.hidden=true
    status.classList.remove('error')
    status.textContent=empty
    status.removeAttribute('aria-busy')
    canListen=!!item
    if(!key)return
    job=new AbortController()
    const {signal}=job
    status.setAttribute('aria-busy','true')
    status.textContent='Đang chép lời trên máy…'
    retry.onclick=()=>read(key,item)
    try{
      if(!local?.transcribe)throw Error('Mở CutFlow trên web local để chép lời.')
      const source=item instanceof File?await local.upload(item):key
      if(signal.aborted)return
      const result=await local.transcribe(source,signal)
      if(signal.aborted)return
      segments=result.segments
      cuts=result.cuts
      status.textContent='Đã chép lời · '+segments.length+' đoạn'
      edit.hidden=false
      changed()
    }catch(e){
      if(signal.aborted)return
      status.textContent=e.message
      status.classList.add('error')
      retry.hidden=false
    }finally{
      if(!signal.aborted)status.removeAttribute('aria-busy')
    }
  }
  edit.onclick=()=>{
    player.hidden=!canListen
    if(canListen)player.src=video.src
    rows.replaceChildren()
    for(const segment of segments){
      const row=document.createElement('div'),stamp=document.createElement('button'),text=document.createElement('textarea')
      stamp.textContent=time(segment.start)
      stamp.disabled=!canListen
      stamp.title=canListen?'Nghe từ đây':'Mốc trong video gốc'
      stamp.onclick=()=>{player.currentTime=segment.start;player.play().catch(()=>{})}
      text.value=segment.text
      text.rows=2
      text.setAttribute('aria-label','Lời tại '+stamp.textContent)
      row.append(stamp,text)
      rows.append(row)
    }
    openDialog('transcript')
    rows.scrollTop=0
  }
  dialog.onclose=()=>{player.pause();player.removeAttribute('src');player.load()}
  el('save-speech').onclick=()=>{
    const inputs=rows.querySelectorAll('textarea')
    segments=segments.map((segment,i)=>({...segment,text:inputs[i].value.trim()}))
    dialog.close()
    status.textContent='Đã sửa lời · '+segments.length+' đoạn'
    changed()
  }
  el('speech-step').onchange=changed
  function speech(){
    return {segments,cuts,subtitles:el('head-subs').checked,trimSilence:el('trim-silence').checked,
      denoise:el('denoise').checked,normalize:el('normalize').checked,removeFillers:el('remove-fillers').checked,
      suggestShorten:el('suggest-shorten').checked,findHook:el('find-hook').checked}
  }
  function validationMessage(){
    if(status.hasAttribute('aria-busy')||!segments.length&&el('head-subs').checked){
      status.scrollIntoView({block:'center'})
      if(status.hasAttribute('aria-busy'))status.textContent='Hãy đợi chép xong lời rồi dựng video.'
      else retry.focus()
      return status.textContent
    }
    if(mode==='paste'&&driveFile(url.value)){
      drive.start()
      el('broll-drive').scrollIntoView({block:'nearest'})
      return 'Đang tải video minh họa. Khi tải xong, hãy bấm Dựng với AI.'
    }
    if(mode==='paste'&&!validLink()||mode==='upload'&&!libraryItem&&!files.files.length){
      showMessage('broll-error',mode==='paste'?linkError:'Hãy chọn video minh họa hoặc chọn Bỏ qua.')
      el('broll-error').scrollIntoView({block:'nearest'})
      return el('broll-error').textContent
    }
  }
  let mode='auto',libraryItem
  const files=el('broll-files'),url=el('broll-url')
  const tabs=el('broll-step').querySelectorAll('[data-broll]')
  const add=el('broll-add')
  const linkError='Hãy dán link tệp hoặc thư mục Google Drive, video TikTok hoặc YouTube.'
  const validLink=()=>driveFolder(url.value)||videoLink(url.value.trim())
  const drive=driveImport(url,add,el('broll-drive'),el('broll-error'),useClip,local)
  add.onclick=()=>drive.busy?drive.cancel():drive.start()
  url.onkeydown=e=>{if(e.key==='Enter')drive.start()}
  function select(value){
    drive.cancel()
    mode=value
    for(const b of tabs){
      const active=b.dataset.broll===value
      b.setAttribute('aria-pressed',active)
      el('broll-'+b.dataset.broll).hidden=!active
    }
    updateLink()
    changed()
  }
  for(const b of tabs)b.onclick=()=>select(b.dataset.broll)
  el('broll-pick').onclick=()=>files.click()
  function useClip(item){
    libraryItem=item
    files.value=''
    el('broll-names').textContent=item.name+(item.key?' · Google Drive':' · Từ kho video')
    url.value=''
    add.hidden=true
    select('upload')
  }
  el('broll-shelf').onclick=()=>events.cutShowLibrary(null,useClip)
  files.onchange=()=>{
    libraryItem=null
    showMessage('broll-error')
    el('broll-names').textContent=Array.from(files.files,f=>f.name).join(' · ')
    changed()
  }
  el('broll-query').oninput=()=>{showMessage('broll-error');changed()}
  function updateLink(){
    add.hidden=!driveFile(url.value)
    const paste=mode==='paste'
    showMessage('broll-error',paste&&url.value.trim()&&!validLink()?linkError:'')
    showMessage('broll-drive',paste&&driveFolder(url.value)?'Đã nhận link thư mục Drive. Khi dựng, AI sẽ chọn cảnh từ cả thư mục con. Cần quyền xem và tải qua liên kết.':'')
  }
  url.oninput=()=>{updateLink();changed()}
  async function broll(path){
    const value={mode}
    if(mode==='paste'){
      const folder=driveFolder(url.value)
      if(folder){
        value.folderUrl=folder
        value.folderGuide='Dùng node <công cụ> <URL> với công cụ web-app-mockup/drive-folder.mjs cạnh thư mục video-editing-skills trong đường dẫn skillGuide. Truyền folderUrl để liệt kê video cả trong thư mục con, sau đó truyền từng URL tệp cần dùng để tải vào thư mục dự án. Trường key là tên tệp đã tải. Nếu không đọc được nguồn, báo lại người dùng.'
      }
      else if(!driveFile(url.value)&&videoLink(url.value.trim()))value.url=url.value.trim()
    }
    if(mode==='upload')value.files=libraryItem?[await path(libraryItem.key||'@library:'+libraryItem.id)]:await Promise.all(Array.from(files.files,async file=>path(await local.upload(file))))
    return value
  }
  return {read,speech,validationMessage,broll,auto:()=>mode==='auto',
    useVideo:link=>{url.value=link;select('paste');if(driveFile(link))drive.start()}}
}
