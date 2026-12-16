(()=>{
  const projects=[]
  let current,creating=false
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
  function update(){
    const {el}=current
    for(const p of projects)p.local?.listen(p===current||!!p.aiStatus)
    el('projects-open').hidden=projects.length<2
    el('projects-open').querySelector('span').textContent=projects.length+' dự án'
    if(el('queue').open)showProjects(el)
  }
  window.initCutQueue=owner=>{
    projects.push(owner)
    current=owner
    const {el,showMessage,openDialog}=owner
    el('queue-open').onclick=el('projects-open').onclick=()=>{
      showMessage('queue-error')
      openDialog('queue')
      update()
    }
    el('queue-open').hidden=el('new-project').hidden=el('queue-new').hidden=!window.newCutflowProject
    el('new-project').onclick=el('queue-new').onclick=create
    update()
    return {update}
  }
  window.addEventListener('beforeunload',e=>{
    if(projects.some(p=>p.aiStatus)||projects.length>1){e.preventDefault();e.returnValue=true}
  })
})()
