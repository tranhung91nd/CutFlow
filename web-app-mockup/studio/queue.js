(()=>{
  const projects=[],waiting=[],history=[]
  let current,active,sequence=0,creating=false
  function add(tag,parent,text){
    const node=document.createElement(tag)
    if(text)node.textContent=text
    parent.append(node)
    return node
  }
  function switchTo(project){
    current.el('queue').close()
    if(current===project)return
    current.pause()
    current.root.replaceWith(project.root)
    current=project
    window.scrollTo(0,0)
    update()
    project.activate()
  }
  async function create(){
    if(creating)return
    creating=true
    const previous=current
    previous.el('new-project').disabled=previous.el('queue-new').disabled=true
    try{
      const {root,local}=await window.newCutflowProject()
      if(current!==previous)return
      root.querySelector('#cf-name span').textContent='Video '+(projects.length+1)
      previous.el('queue').close()
      previous.pause()
      previous.root.replaceWith(root)
      try{createCutEditor(root,local)}
      catch(e){
        root.replaceWith(previous.root)
        if(current!==previous){projects.pop();current=previous}
        local.listen(false)
        throw e
      }
      window.scrollTo(0,0)
    }catch{
      if(!previous.el('queue').open)previous.openDialog('queue')
      update()
      previous.showMessage('queue-error','Không mở được dự án mới. Kiểm tra kết nối CutFlow rồi thử lại.')
    }finally{
      creating=false
      previous.el('new-project').disabled=previous.el('queue-new').disabled=false
    }
  }
  function showProjects(el){
    const list=el('projects')
    list.replaceChildren()
    projects.forEach((project,i)=>{
      const button=add('button',list)
      if(project===current)button.setAttribute('aria-current','true')
      const status=project.aiStatus
      if(status)button.className='has-ai'
      add('span',button,String(i+1).padStart(2,'0'))
      const label=add('div',button)
      add('b',label,project.name)
      add('small',label,status||project.mode)
      button.onclick=()=>switchTo(project)
    })
  }
  const jobFor=owner=>active?.owner===owner?active:waiting.find(job=>job.owner===owner)
  function update(){
    const {el}=current
    const count=waiting.length+Number(!!active)
    const busy=projects.filter(p=>p.aiStatus&&!jobFor(p))
    for(const p of projects)p.local?.listen(p===current||p===active?.owner||!!p.aiStatus)
    const total=count+busy.length
    el('queue-count').hidden=!total
    el('queue-count').textContent=total
    el('queue-open').setAttribute('aria-label',total?'Hàng đợi, '+total+' tác vụ':'Hàng đợi')
    el('projects-open').hidden=projects.length<2
    el('projects-open').querySelector('span').textContent=projects.length+' dự án'
    const pending=jobFor(current)
    el('build').querySelector('span').textContent=pending?'Xem hàng đợi':active?'Thêm vào hàng đợi':'Dựng với AI'
    const needsReply=current.aiStatus==='AI cần xác nhận'
    el('task').classList.toggle('is-waiting',!!pending&&(pending!==active||needsReply))
    if(pending&&pending===active&&!pending.stopping){
      el('render-state').textContent=needsReply?'Chờ bạn xác nhận trong chat':pending.message
    }
    const panel=el('queue')
    if(!panel.open)return
    showProjects(el)
    el('queue-empty').hidden=!!(count||history.length)
    el('job-summary').textContent=[active&&'1 đang dựng',waiting.length&&waiting.length+' đang chờ'].filter(Boolean).join(' · ')
    const list=el('jobs')
    list.replaceChildren()
    for(const job of [active,...waiting,...history]){
      if(!job)continue
      const {config,owner}=job
      const row=add('article',list)
      row.dataset.state=job.state
      const title=add('div',row)
      add('b',title,'#'+job.number+' · '+config.name)
      add('span',title,{running:owner.aiStatus==='AI cần xác nhận'?owner.aiStatus:'AI đang dựng',waiting:'Đang chờ',done:'Hoàn tất',partial:'Có bản nháp',cancelled:'Đã hủy',error:'Lỗi'}[job.state])
      add('small',row,[config.mode==='talking-head'?'Talking Head':'Video quảng cáo',job.label,config.options.wide?'16:9':'9:16',config.options.quality+'p'].join(' · '))
      if(job===active)add('progress',row)
      const footer=add('footer',row)
      add('small',footer,job.state==='waiting'?'Vị trí chờ '+(waiting.indexOf(job)+1):job.message)
      const action=(label,run)=>{add('button',footer,label).onclick=run}
      if(job===active){
        action('Mở chat',()=>{switchTo(owner);owner.revealChat()})
        if(!job.checking)action('Dừng',()=>cancel(job))
      }else if(job.state==='waiting')action('Hủy',()=>cancel(job))
      else{
        if(job.output)action('Xem',()=>{switchTo(owner);owner.events.cutShowLibrary(job.output)})
        if(job===owner.partial)action('Tiếp tục dựng',()=>{switchTo(owner);owner.resumeRender(job)})
        else action('Dựng lại',()=>{switchTo(owner);owner.requestRender()})
      }
    }
  }
  function archive(job,state,message){
    job.state=state
    job.message=message
    history.unshift(job)
    if(history.length>5)history.pop()
    job.owner.renderNote(message,state==='error')
    update()
  }
  function cancel(job){
    if(!job)return
    if(job===active){
      job.stopping=true
      job.owner.stop()
    }else if(job.state==='waiting'){
      waiting.splice(waiting.indexOf(job),1)
      archive(job,'cancelled','Đã hủy lượt chờ.')
    }
  }
  async function startNext(){
    if(active||!waiting.length)return
    const job=active=waiting.shift()
    const {owner}=job
    job.state='running'
    job.message='AI đang dựng video'
    owner.renderNote(job.message)
    update()
    let result
    try{result=await owner.runAI(job)}
    catch(e){result={error:e.message}}
    active=null
    if(result.stopped)archive(job,'cancelled','Đã dừng dựng video.')
    else if(result.error)archive(job,'error',result.error)
    else if(result.partial){
      owner.partial=job
      owner.el('watch').textContent='Tiếp tục dựng'
      owner.el('watch').hidden=false
      archive(job,'partial','AI đã dừng ở bản nháp. Chưa có video hoàn chỉnh.')
    }
    else{
      job.output=owner.lastOutput=result.output
      owner.el('watch').hidden=false
      archive(job,'done','Đã lưu bản AI vào kho video.')
    }
    startNext()
  }
  function addJob(owner,payload){
    waiting.push({owner,...payload,number:++sequence,state:'waiting'})
    owner.partial=null
    owner.el('watch').textContent='Xem bản dựng'
    owner.el('watch').hidden=true
    if(!active)return startNext()
    owner.renderNote('Đang chờ đến lượt dựng')
    update()
  }
  window.initCutQueue=owner=>{
    projects.push(owner)
    current=owner
    const {el,events,showMessage,openDialog}=owner
    el('queue-open').onclick=el('projects-open').onclick=()=>{
      showMessage('queue-error')
      openDialog('queue')
      update()
    }
    el('new-project').hidden=el('queue-new').hidden=el('project-list').hidden=!window.newCutflowProject
    el('new-project').onclick=el('queue-new').onclick=create
    el('watch').onclick=()=>owner.partial?owner.resumeRender(owner.partial):events.cutShowLibrary(owner.lastOutput)
    el('cancel').onclick=()=>cancel(jobFor(owner))
    update()
    return {update,addJob:payload=>addJob(owner,payload),get current(){return jobFor(owner)}}
  }
  window.addEventListener('beforeunload',e=>{
    if(active||projects.some(p=>p.aiStatus)||projects.length>1){e.preventDefault();e.returnValue=true}
  })
})()
