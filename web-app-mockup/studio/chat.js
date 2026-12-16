window.createCutChat=function({el,ai,call,brief,notifyChat,updateSession,updateAd,openDialog,local}){
  const log=el('messages'), input=el('chat-text'),send=el('insert'),files=el('chat-files'),box=el('attachments')
  const hint='Enter để gửi · Shift + Enter để xuống dòng'
  const history=[],uploads=new WeakMap()
  let run,current,pending=[],pinned=true,preparing=false
  function clockText(ms){
    const t=Math.floor(ms/1000),h=Math.floor(t/3600),m=Math.floor(t/60)%60,sec=String(t%60).padStart(2,'0')
    return h?h+':'+String(m).padStart(2,'0')+':'+sec:m+':'+sec
  }
  function durationText(ms){
    const t=Math.max(1,Math.round(ms/1000)),h=Math.floor(t/3600),m=Math.floor(t/60)%60,sec=t%60
    return [h&&h+' giờ',m&&m+' phút',(sec||!h&&!m)&&sec+' giây'].filter(Boolean).join(' ')
  }
  function node(tag,parent,text,cls){
    const n=document.createElement(tag)
    if(cls)n.className=cls
    if(text)n.textContent=text
    parent.append(n)
    return n
  }
  function button(parent,text,click){
    const b=node('button',parent,text)
    b.onclick=click
    return b
  }
  function resize(){
    input.style.height='auto'
    input.style.height=Math.min(input.scrollHeight,150)+'px'
    send.disabled=!run&&!input.value.trim()&&!pending.length
    el('steer').hidden=!run||current.choice.provider!=='codex'||!input.value.trim()||!!pending.length
  }
  function bottom(force=false){
    if(force)pinned=true
    if(pinned)log.scrollTop=log.scrollHeight
    el('latest').hidden=pinned||log.hidden
  }
  log.onscroll=()=>{
    pinned=log.scrollHeight-log.scrollTop-log.clientHeight<44
    el('latest').hidden=pinned||log.hidden
  }
  el('latest').onclick=()=>bottom(true)
  new ResizeObserver(()=>bottom()).observe(log)
  input.addEventListener('input',resize)
  input.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&run&&!e.isComposing)submit()
  })
  el('steer').onclick=async()=>{
    const turn=run,text=input.value.trim()
    if(!turn||!text||turn.stopping)return
    el('steer').disabled=true
    try{
      await call('chatSteer',{thread:current.id,text})
      node('div',turn.steps,text,'cf-steer-note')
      if(input.value.trim()===text)input.value=''
      resize()
      bottom(true)
      if(run===turn)notifyChat('AI đã nhận yêu cầu bổ sung.')
    }catch(e){notifyChat(e.message)}
    finally{el('steer').disabled=false}
  }
  function refresh(){
    box.hidden=!pending.length
    el('history').hidden=el('new-chat').hidden=!history.length
    for(const id of ['history','new-chat'])el(id).disabled=!!run
    el('greeting').hidden=!!current
    log.hidden=!current
    send.classList.toggle('cf-stop',!!run)
    send.title=run?'Dừng trả lời':'Gửi tin nhắn'
    send.setAttribute('aria-label',send.title)
    resize()
    bottom()
  }
  function switchTo(thread,focus=true){
    if(run)return
    current=thread
    log.replaceChildren()
    if(thread){
      ai.restore(thread.choice)
      log.append(thread.view)
    }
    updateAd()
    bottom(true)
    notifyChat(hint)
    if(focus)input.focus()
  }
  el('new-chat').onclick=()=>switchTo(null)
  el('history').onclick=()=>{
    const list=el('chat-list')
    list.replaceChildren()
    for(const thread of history){
      const b=button(list,'',()=>{el('chats').close();switchTo(thread)})
      node('span',b,thread.title)
      node('small',b,thread.model+' · '+thread.time)
      b.setAttribute('aria-pressed',current===thread)
    }
    openDialog('chats')
  }
  function attachment(parent,file,remove){
    const chip=node('span',parent,'','cf-chat-file')
    const img=node('img',chip)
    img.alt=''
    img.onload=img.onerror=()=>URL.revokeObjectURL(img.src)
    img.src=URL.createObjectURL(file)
    node('span',chip,file.name).title=file.name
    if(remove)button(chip,'×',remove).setAttribute('aria-label','Bỏ '+file.name)
  }
  function showFiles(list){
    pending=list
    box.replaceChildren()
    pending.forEach(file=>attachment(box,file,()=>showFiles(pending.filter(f=>f!==file))))
    box.hidden=!pending.length
    resize()
  }
  function addFiles(list){
    const all=[...pending,...list]
    if(all.length>6)return notifyChat('Đính kèm tối đa 6 ảnh mỗi lượt.')
    for(const file of list){
      if(!/\.(jpe?g|png|webp|gif)$/i.test(file.name))
        return notifyChat('Chat chỉ nhận ảnh. Chọn video và nhạc trong phần thiết lập.')
      if(!file.size||file.size>5*1024*1024)return notifyChat('Ảnh trống hoặc vượt quá 5 MB.')
    }
    showFiles(all)
    input.focus()
    notifyChat('AI sẽ xem các ảnh này khi viết lại câu lệnh.')
  }
  el('attach').onclick=()=>files.click()
  files.onchange=()=>{addFiles([...files.files]);files.value=''}
  input.addEventListener('paste',e=>{
    if(e.clipboardData.files.length){e.preventDefault();addFiles([...e.clipboardData.files])}
  })
  el('chat').addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()})
  el('chat').addEventListener('drop',e=>{
    if(e.dataTransfer.files.length){e.preventDefault();e.stopPropagation();addFiles([...e.dataTransfer.files])}
  })
  function upload(file){
    if(!uploads.has(file))uploads.set(file,local.attach(file).catch(e=>{uploads.delete(file);throw e}))
    return uploads.get(file)
  }
  function copy(parent,text,label='Sao chép'){
    const b=button(parent,label,async()=>{
      try{await navigator.clipboard.writeText(text());b.textContent='Đã chép'}
      catch{b.textContent='Không chép được'}
      setTimeout(()=>b.textContent=label,1600)
    })
  }
  function startThread(title){
    current={id:crypto.randomUUID(),title,view:document.createElement('div'),choice:ai.value(),model:ai.name(),
      time:new Date().toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})}
    log.replaceChildren(current.view)
    history.unshift(current)
  }
  // Every prompt version is editable; the newest one edited or written becomes the base for the next rewrite.
  function promptBox(parent,text,thread){
    const area=node('textarea',parent,'','cf-prompt-text')
    area.value=text
    area.spellcheck=false
    area.setAttribute('aria-label','Câu lệnh dựng video')
    area.oninput=()=>{thread.prompt=area.value}
    thread.prompt=text
    const actions=node('div',parent,'','cf-chat-buttons')
    copy(actions,()=>area.value,'Sao chép câu lệnh')
    return area
  }
  function showPrompt(text,label){
    if(run)return
    if(!current)startThread('Câu lệnh · '+label)
    const card=node('article',current.view,'','cf-ai-msg cf-prompt-card')
    node('div',card,'Câu lệnh từ thiết lập · '+label,'cf-chat-meta')
    promptBox(card,text,current)
    updateSession()
    bottom(true)
    notifyChat('Sửa trực tiếp hoặc nhắn AI cách viết lại, rồi bấm Sao chép câu lệnh.')
  }
  function paint(){
    run.content.replaceChildren(window.formatChatText(run.answer))
    bottom()
  }
  function finish({error,stopped}){
    cancelAnimationFrame(run.frame)
    clearInterval(run.timer)
    const {answer,body,progress,text,attachments,content,thread}=run
    progress.remove()
    if(!error&&!stopped&&answer.trim()){
      content.replaceChildren()
      promptBox(content,answer.trim(),thread)
    }else paint()
    if(error)node('div',body,error,'error')
    node('div',body,(error?'Lỗi sau ':stopped?'Đã dừng sau ':'Hoàn thành sau ')+durationText(Date.now()-run.started)+' · bắt đầu lúc '+run.startedAt,'cf-chat-meta cf-chat-duration')
    if(error||stopped)button(node('div',body,'','cf-chat-buttons'),'Thử lại',()=>{if(!run)submit(text,attachments)})
    run=null
    updateSession()
    notifyChat(hint)
    bottom()
  }
  local.events.cutChatEvent=e=>{
    if(!run||e.thread!==current.id)return
    if(e.type==='done')return finish(e)
    if(e.type==='activity'){
      const group=node('details',run.steps)
      node('summary',group,e.title)
      if(e.detail)node('pre',group,e.detail)
      run.status.textContent='Đang xử lý…'
    }
    if(e.type==='delta'){
      run.answer+=e.text
      run.status.textContent='Đang viết lại…'
      if(!run.frame)run.frame=requestAnimationFrame(()=>{run.frame=null;paint()})
    }
    bottom()
  }
  async function submit(retry,attachments=pending){
    if(run){
      if(run.stopping)return
      const turn=run
      turn.stopping=true
      turn.status.textContent='Đang dừng…'
      if(turn.sent)try{await call('chatStop')}catch(e){
        if(run===turn){turn.stopping=false;notifyChat(e.message)}
      }
      return
    }
    if(preparing)return
    const text=retry||input.value.trim()||(attachments.length?'Viết lại câu lệnh theo ảnh đính kèm.':'')
    if(!text)return
    if(!current?.prompt){
      preparing=true
      try{if(!await brief())return}
      finally{preparing=false}
    }
    const choice=ai.value()
    current.choice=choice
    current.model=ai.name()
    current.time=new Date().toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})
    const user=node('article',current.view,'','cf-user-msg')
    for(const file of attachments)attachment(user,file)
    node('div',user,text,'cf-user-text')
    const tools=node('div',user,'','cf-chat-buttons')
    button(tools,'Sửa',()=>{
      if(run)return
      input.value=text
      showFiles(attachments)
      input.focus()
      notifyChat('Sửa nội dung rồi gửi thành tin nhắn mới.')
    })
    const body=node('article',current.view,'','cf-ai-msg')
    node('div',body,ai.name(),'cf-chat-meta')
    const steps=node('div',body,'','cf-steps')
    const content=node('div',body,'','cf-response')
    const progress=node('div',body,'','cf-chat-progress')
    const status=node('div',progress,'Đang chuẩn bị…','cf-thinking')
    const clock=node('span',progress,'0:00','cf-chat-clock')
    const started=Date.now()
    clock.title='Thời gian từ lúc gửi yêu cầu'
    run={text,attachments,body,steps,content,status,progress,answer:'',started,thread:current,
      startedAt:new Date(started).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}),
      timer:setInterval(()=>{clock.textContent=clockText(Date.now()-started)},1000)}
    if(!retry){input.value='';showFiles([])}
    updateSession()
    bottom(true)
    input.focus()
    const turn=run
    try{
      const keys=await Promise.all(attachments.map(upload))
      if(turn.stopping){finish({stopped:true});return}
      status.textContent='Đang viết lại…'
      turn.sent=true
      await call('chatSend',{thread:current.id,text,draft:current.prompt||'',files:keys,...choice})
    }catch(e){if(run===turn)finish({error:e.message})}
  }
  notifyChat(hint)
  return {submit,resize,refresh,showPrompt,get busy(){return !!run},
    modelChanged(){
      if(current&&current.choice.provider!==ai.value().provider){
        const prompt=current.prompt
        switchTo(null,false)
        if(prompt)showPrompt(prompt,'chuyển từ chat trước')
        notifyChat('Đã mở chat mới khi đổi dòng mô hình. Chat trước vẫn có trong lịch sử.')
      }
    }
  }
}
