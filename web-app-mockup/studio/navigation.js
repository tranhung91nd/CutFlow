window.initCutNavigation=({el,call,openDialog,showMessage,voice,getVoice,setVoice})=>{
  const nav=el('nav'),menu=el('menu'),backdrop=el('menu-backdrop')
  const compact=el('collapse'),prefs=el('preferences')
  function read(key){
    try{return localStorage.getItem('cutflow.'+key)}catch{return null}
  }
  function store(key,value){
    try{localStorage.setItem('cutflow.'+key,value)}
    catch{showMessage('prefs-error','Trình duyệt chưa cho phép lưu cài đặt.')}
  }
  function fold(state){
    nav.classList.toggle('compact',state)
    compact.setAttribute('aria-expanded',!state)
    compact.title=state?'Mở rộng thanh điều hướng':'Thu gọn thanh điều hướng'
    compact.setAttribute('aria-label',compact.title)
  }
  fold(read('compact')==='true')
  compact.onclick=()=>{
    fold(!nav.classList.contains('compact'))
    store('compact',nav.classList.contains('compact'))
  }
  function drawer(open){
    nav.classList.toggle('open',open)
    menu.setAttribute('aria-expanded',open)
    backdrop.hidden=!open
    if(open)compact.focus()
    else menu.focus({preventScroll:true})
  }
  menu.onclick=()=>drawer(true)
  backdrop.onclick=()=>drawer(false)
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!backdrop.hidden)drawer(false)
  })
  nav.addEventListener('click',e=>{
    if(!backdrop.hidden&&e.target.closest('.cf-nav-item'))drawer(false)
  })
  el('editor-open').onclick=()=>{
    if(el('nav').closest('#cutflow').classList.contains('chat-large'))el('enlarge-chat').click()
    if(el('modes').closest('.zoom'))el('expand').click()
    el('modes').parentElement.scrollTop=0
    el('modes').scrollIntoView({block:'nearest'})
  }
  const pages=[['shelf','shelf-open'],['preferences','preferences-open'],['queue','queue-open']]
  const observer=new MutationObserver(()=>{
    const current=pages.find(([id])=>el(id).open)?.[1]||'editor-open'
    nav.querySelector('[aria-current]')?.removeAttribute('aria-current')
    el(current).setAttribute('aria-current','page')
  })
  for(const [id] of pages)observer.observe(el(id),{attributes:true,attributeFilter:['open']})
  const size=el('size'),quality=el('default-size'),speaker=el('default-voice')
  quality.innerHTML=size.innerHTML
  if(read('size')==='720'){size.value='720';size.onchange()}
  const restoreVoice=()=>{
    const saved=read('voice')
    if(saved&&Array.from(voice.options).some(o=>o.value===saved))setVoice(saved)
  }
  restoreVoice()
  function loadSpeakers(){
    speaker.innerHTML=voice.innerHTML
    speaker.querySelector('[id]')?.removeAttribute('id')
    speaker.value=getVoice()
  }
  speaker.onchange=()=>{
    setVoice(speaker.value)
    store('voice',speaker.value)
  }
  quality.onchange=()=>{
    size.value=quality.value
    size.onchange()
    store('size',size.value)
  }
  const storage=el('storage-path'),change=el('storage-pick')
  async function directory(choose){
    change.disabled=true
    showMessage('prefs-error')
    try{
      storage.textContent=await call(choose?'chooseStorage':'storage')
    }catch(e){showMessage('prefs-error',e.message)}
    finally{change.disabled=false}
  }
  change.onclick=()=>directory(true)
  const aiList=el('ai-tools'),aiRefresh=el('ai-refresh')
  function aiCard(tool){
    const card=document.createElement('div'),title=document.createElement('strong')
    const badge=document.createElement('span'),version=document.createElement('span')
    card.className='cf-ai-card'
    card.setAttribute('role','listitem')
    title.textContent=tool.name
    const ok=tool.installed&&tool.loggedIn===true,warn=tool.installed&&tool.loggedIn===false
    badge.className='cf-ai-badge'+(ok?' ok':warn?' warn':'')
    badge.textContent=!tool.installed?'Chưa cài':ok?'Đã kết nối':warn?'Chưa đăng nhập':'Đã cài'
    version.className='cf-ai-version'
    version.textContent=tool.installed?tool.version:tool.install
    card.append(title,badge,version)
    const button=document.createElement('button')
    button.className='cf-button'
    if(!tool.installed){
      button.textContent=tool.install.includes(' ')&&!/^Cài /.test(tool.install)?'Sao chép lệnh cài':'Xem hướng dẫn'
      button.onclick=async()=>{
        if(/^Cài /.test(tool.install))return showMessage('prefs-error',tool.install)
        try{await navigator.clipboard.writeText(tool.install);button.textContent='Đã sao chép'}
        catch{showMessage('prefs-error','Hãy chạy trong Terminal: '+tool.install)}
      }
    }else{
      button.textContent=ok?'Đăng nhập lại':'Đăng nhập'
      button.onclick=async()=>{
        showMessage('prefs-error')
        try{await call('aiLogin',{id:tool.id});button.textContent='Đã mở Terminal'}
        catch(e){showMessage('prefs-error',e.message)}
      }
    }
    card.append(button)
    return card
  }
  async function checkAI(){
    if(!call){aiList.textContent='Mở bản web local để kiểm tra kết nối AI.';aiRefresh.hidden=true;return}
    aiRefresh.disabled=true
    aiList.textContent='Đang kiểm tra Claude, Codex và Gemini…'
    try{aiList.replaceChildren(...(await call('aiTools')).map(aiCard))}
    catch(e){aiList.textContent='';showMessage('prefs-error',e.message)}
    finally{aiRefresh.disabled=false}
  }
  aiRefresh.onclick=checkAI
  el('preferences-open').onclick=()=>{
    checkAI()
    loadSpeakers()
    quality.value=size.value
    openDialog('preferences')
    if(call)directory(false)
    else storage.textContent='Mở bản web local để chọn thư mục lưu.'
    change.hidden=!call
  }
  return ()=>{restoreVoice();if(prefs.open)loadSpeakers()}
}
