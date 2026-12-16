window.createCutChat=function({el,ai,call,setup,confirmLink,projectReady,notifyChat,updateSession,updateAd,openDialog,advanced,videoLink,useVideo,local,watchPreview}){
  const log=el('messages'), input=el('chat-text'),send=el('insert'),files=el('chat-files'),box=el('attachments')
  const hint='Enter để gửi · Shift + Enter để xuống dòng'
  const history=[],prompts=new Map(),uploads=new WeakMap()
  let run,current,pending=[],pinned=true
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
    send.disabled=!advanced()&&!run&&!input.value.trim()&&!pending.length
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
    if(prompts.size)return notifyChat('Hãy xử lý yêu cầu xác nhận trước khi nhắn thêm.')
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
    const terminal=advanced()
    el('auto-commands').hidden=terminal||!current?.autoCommands
    if(current?.autoCommands)el('auto-commands').querySelector('span').textContent=current.choice.provider==='codex'
      ?'Đang tự duyệt mọi lệnh trong chat này':'Đang tự duyệt lệnh và thao tác tệp trong chat này'
    el('context').hidden=!terminal
    el('attach').hidden=terminal
    box.hidden=terminal||!pending.length
    el('history').hidden=terminal||!history.length
    el('new-chat').hidden=terminal||!history.length
    el('connect').hidden=terminal||!!run
    for(const id of ['history','new-chat'])el(id).disabled=!!run
    el('greeting').hidden=terminal||!!current
    log.hidden=terminal||!current
    if(!terminal){
      send.classList.toggle('cf-stop',!!run)
      send.title=run?'Dừng trả lời':'Gửi tin nhắn'
      send.setAttribute('aria-label',send.title)
    }
    resize()
    bottom()
  }
  function switchTo(thread,focus=true){
    if(run||advanced())return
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
  el('stop-auto').onclick=()=>{
    current.autoCommands=false
    refresh()
    notifyChat('Đã tắt tự duyệt. CutFlow sẽ hỏi khi cần cấp quyền.')
  }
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
    if(file.type.startsWith('image/')){
      const img=node('img',chip)
      img.alt=''
      img.onload=img.onerror=()=>URL.revokeObjectURL(img.src)
      img.src=URL.createObjectURL(file)
    }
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
    if(advanced())return
    const all=[...pending,...list]
    if(all.length>6)return notifyChat('Đính kèm tối đa 6 tệp mỗi lượt.')
    for(const file of list){
      if(!/\.(jpe?g|png|webp|gif|txt|md|srt|vtt|pdf|csv|json|docx|xlsx)$/i.test(file.name))
        return notifyChat('Thêm ảnh hoặc tài liệu vào chat. Chọn video và nhạc trong phần thiết lập.')
      const limit=file.type.startsWith('image/')?5:20
      if(!file.size||file.size>limit*1024*1024)return notifyChat('Tệp trống hoặc vượt quá '+limit+' MB.')
    }
    showFiles(all)
    input.focus()
    notifyChat('AI sẽ nhận các tệp này khi bạn gửi tin nhắn.')
  }
  el('attach').onclick=()=>files.click()
  files.onchange=()=>{addFiles([...files.files]);files.value=''}
  input.addEventListener('paste',e=>{
    if(!advanced()&&e.clipboardData.files.length){e.preventDefault();addFiles([...e.clipboardData.files])}
  })
  el('chat').addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()})
  el('chat').addEventListener('drop',e=>{
    if(e.dataTransfer.files.length){e.preventDefault();e.stopPropagation();addFiles([...e.dataTransfer.files])}
  })
  function upload(file){
    if(!uploads.has(file))uploads.set(file,local.attach(file).catch(e=>{uploads.delete(file);throw e}))
    return uploads.get(file)
  }
  function copy(parent,text){
    const b=button(parent,'Sao chép',async()=>{
      try{await navigator.clipboard.writeText(text);b.textContent='Đã chép'}
      catch{b.textContent='Không chép được'}
      setTimeout(()=>b.textContent='Sao chép',1600)
    })
  }
  function dismiss(id){
    prompts.get(id)?.card.remove()
    prompts.delete(id)
    updateSession()
  }
  // Servers still running the previous version omit the file flag.
  function legacyFile(provider,title,detail){
    if(provider==='claude')return ['Đọc tệp','Ghi tệp','Chỉnh sửa tệp','Tìm tệp','Tìm nội dung','MultiEdit','NotebookEdit','LS'].includes(title)
    return provider==='gemini'&&title==='Gemini cần bạn xác nhận'&&
      /^File [^\n]+\n\{\n/.test(detail)&&/^  "Path": "\//m.test(detail)
  }
  function ask(event){
    const {id,title,detail,questions}=event
    if(run.stopping||prompts.has(id))return
    const turn=run,thread=current
    const provider=thread.choice.provider
    const command=event.command??(provider==='codex'?title==='Cho phép thực hiện lệnh này?':title==='Chạy lệnh')
    const continuous=event.type==='approval'&&!questions&&(command||(event.file??legacyFile(provider,title,detail)))
    const card=node('div',run.body,'','cf-ask')
    const prompt={card}
    prompts.set(id,prompt)
    node('strong',card,title)
    if(detail)node('pre',card,detail)
    const fields=[]
    for(const q of questions||[]){
      const label=node('label',card,q.question)
      const field=node('textarea',label)
      field.rows=2
      for(const opt of q.options||[]){
        const b=button(card,opt.label,()=>{field.value=opt.label;field.focus()})
        b.title=opt.description||''
      }
      fields.push([q.id,field])
    }
    if(continuous)node('small',card,provider==='codex'
      ?'Cho phép liên tục sẽ tự duyệt mọi lệnh trong chat này, kể cả lệnh sửa tệp hoặc truy cập mạng, đến khi bạn tắt.'
      :'Tự duyệt lệnh và thao tác tệp trong chat này đến khi bạn tắt. Lệnh có thể sửa, xóa tệp hoặc truy cập mạng.')
    const row=node('div',card,'','cf-chat-buttons')
    async function reply(value){
      if(run!==turn||turn.stopping||prompt.sending)return
      prompt.sending=true
      const buttons=card.querySelectorAll('button')
      buttons.forEach(b=>b.disabled=true)
      try{
        await call('chatReply',{thread:thread.id,id,value})
        if(run!==turn)return
        dismiss(id)
        if(!prompts.size)run.status.textContent='Đang xử lý…'
      }catch(e){
        if(run!==turn||!prompts.has(id))return
        if(card.hidden)thread.autoCommands=false
        card.hidden=prompt.sending=false
        buttons.forEach(b=>b.disabled=false)
        notifyChat(e.message)
        updateSession()
        bottom(true)
      }
    }
    button(row,questions?'Bỏ qua':'Từ chối',()=>reply(false))
    button(row,questions?'Trả lời':'Cho phép một lần',()=>{
      if(fields.some(([,f])=>!f.value.trim()))return notifyChat('Điền câu trả lời hoặc chọn Bỏ qua.')
      reply(questions?Object.fromEntries(fields.map(([key,f])=>[key,f.value.trim()])):true)
    })
    if(continuous){
      prompt.allow=()=>{
        if(prompt.sending)return
        card.hidden=true
        reply(true)
      }
      button(row,'Cho phép liên tục',()=>{
        thread.autoCommands=true
        for(const pending of prompts.values())pending.allow?.()
        if(![...prompts.values()].some(p=>!p.card.hidden))turn.status.textContent='Đang xử lý…'
        updateSession()
      })
      if(thread.autoCommands)return prompt.allow()
    }
    run.status.textContent='Đang chờ bạn xác nhận'
    updateSession()
    bottom(true)
  }
  function paint(){
    run.content.replaceChildren(window.formatChatText(run.answer))
    bottom()
  }
  function finish({error,stopped}){
    run.endPreview?.(error||stopped)
    cancelAnimationFrame(run.frame)
    clearInterval(run.timer)
    for(const id of prompts.keys())dismiss(id)
    paint()
    const {answer,body,progress,text,attachments}=run
    progress.remove()
    if(!error&&!stopped){
      const links=new Set()
      for(const a of run.content.querySelectorAll('a[href]')){
        if(!videoLink(a.href)||links.has(a.href))continue
        links.add(a.href)
        const mode=run.mode
        const b=button(a.parentElement,mode==='talking-head'?'Dùng làm cảnh minh họa':'Dùng video',()=>useVideo(a.href,mode))
        b.className='cf-use-video'
        b.title=a.href
        a.after(b)
      }
    }
    if(error)node('div',body,error,'error')
    node('div',body,(error?'Lỗi sau ':stopped?'Đã dừng sau ':'Hoàn thành sau ')+durationText(Date.now()-run.started)+' · bắt đầu lúc '+run.startedAt,'cf-chat-meta cf-chat-duration')
    const actions=node('div',body,'','cf-chat-buttons')
    if(answer)copy(actions,answer)
    if(!run.job)button(actions,'Thử lại',()=>{if(!run&&!advanced())submit(text,attachments)})
    run.complete?.({error,stopped})
    run=null
    updateSession()
    notifyChat(hint)
    bottom()
  }
  local.events.cutChatEvent=e=>{
    if(!run||e.thread!==current.id)return
    if(e.type==='done')return finish(e)
    if(e.type==='approval'||e.type==='question')return ask(e)
    if(e.type==='dismiss'){dismiss(e.id);run.status.textContent='Đang xử lý…';return}
    if(e.type==='activity'){
      const group=node('details',run.steps)
      node('summary',group,e.title)
      if(e.detail)node('pre',group,e.detail)
      run.status.textContent='Đang xử lý…'
    }
    if(e.type==='delta'){
      run.answer+=e.text
      run.status.textContent='Đang trả lời…'
      if(!run.frame)run.frame=requestAnimationFrame(()=>{run.frame=null;paint()})
    }
    bottom()
  }
  async function submit(retry,attachments=pending,job){
    if(job&&(run||advanced()||current?.id!==job.thread||ai.value().model!==job.choice.model))
      throw Error('Phiên AI đã thay đổi hoặc đang bận. Mở dự án và chọn Dựng lại.')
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
    if(!job&&(advanced()||!confirmLink()))return
    const text=retry||input.value.trim()||(attachments.length?'Xem các tệp đính kèm và cho tôi nhận xét.':'')
    if(!text)return
    const choice=job?.choice||ai.value()
    const shown=job?'Dựng “'+job.config.name+'” theo mẫu '+job.label+' · '+job.config.options.quality+'p':text
    if(!current){
      current={id:crypto.randomUUID(),title:shown,view:document.createElement('div')}
      log.replaceChildren(current.view)
      history.unshift(current)
    }
    current.choice=choice
    current.model=ai.name()
    current.time=new Date().toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'})
    const user=node('article',current.view,'','cf-user-msg')
    for(const file of attachments)attachment(user,file)
    const bubble=node('div',user,job?'':text,'cf-user-text')
    if(job){node('strong',bubble,shown,'cf-user-title');bubble.append(text)}
    const tools=node('div',user,'','cf-chat-buttons')
    copy(tools,text)
    if(!job)button(tools,'Sửa',()=>{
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
    run={text,attachments,body,steps,content,status,progress,answer:'',job,started,
      startedAt:new Date(started).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}),
      timer:setInterval(()=>{clock.textContent=clockText(Date.now()-started)},1000)}
    if(!retry){input.value='';showFiles([])}
    updateSession()
    bottom(true)
    notifyChat('Bạn có thể tiếp tục chỉnh video trong lúc AI làm việc.')
    if(!job)input.focus()
    const turn=run
    const completion=job?new Promise(resolve=>turn.complete=resolve):undefined
    try{
      const [{config},keys]=await Promise.all([job||setup(),Promise.all(attachments.map(upload))])
      if(turn.stopping){finish({stopped:true});return completion}
      status.textContent='Đang xử lý…'
      turn.mode=config.mode
      config.previewFile='previews/'+crypto.randomUUID()+'.mp4'
      turn.endPreview=watchPreview(config,job,text)
      turn.sent=true
      await call('chatSend',{thread:current.id,text,config,files:keys,...choice})
      projectReady()
    }catch(e){if(run===turn)finish({error:e.message})}
    return completion
  }
  notifyChat(hint)
  return {submit,resize,refresh,get busy(){return !!run},get needsReply(){return !!prompts.size},get started(){return history.length>0},
    get thread(){return current?.id},
    stopRender(){if(run?.job)return submit()},
    modelChanged(){
      if(current&&current.choice.provider!==ai.value().provider){
        switchTo(null,false)
        notifyChat('Đã mở chat mới khi đổi dòng mô hình. Chat trước vẫn có trong lịch sử.')
      }
    }
  }
}
