window.createModelPicker = function(root, onChange) {
  const models = [
    {id:'gpt-6.3-astra', name:'GPT-6.3 Astra', provider:'codex', initial:'medium'},
    {id:'gpt-6.2-sol', name:'GPT-6.2 Sol', provider:'codex', initial:'low'},
    {id:'claude-opus-5-5', name:'Claude Opus 5.5', provider:'claude', initial:'medium'},
    {id:'claude-sonnet-5-5', name:'Claude Sonnet 5.5', provider:'claude', initial:'medium'}
  ]
  if(document.querySelector('meta[name="cutflow-gemini"]'))models.push(
    {id:'gemini-4-neon', name:'Gemini 4 Neon', provider:'gemini', initial:'medium', max:3},
    {id:'gemini-4-carbon', name:'Gemini 4 Carbon', provider:'gemini', initial:'medium', max:2}
  )
  const levels = {low:'Thấp', medium:'Vừa', high:'Cao', xhigh:'Rất cao', max:'Max', ultra:'Ultra'}
  const get = id=>root.querySelector('#cf-'+id)
  const buttons = root.querySelectorAll('.cf-model-pick')
  const panel = get('model-panel'), menu = get('model-menu'), list = get('model-list')
  const power = get('power'), slider = get('effort')
  let current, effort, trigger
  const value = ()=>({provider:current.provider, model:current.id, effort})
  function select(model, level) {
    current = model
    slider.max = model.max ?? (model.provider==='claude' ? 4 : 5)
    const index = Object.keys(levels).indexOf(level)
    effort = index>=0 && index<=Number(slider.max) ? level : model.initial
    slider.value = Object.keys(levels).indexOf(effort)
    slider.setAttribute('aria-valuetext', levels[effort])
    slider.style.setProperty('--fill', (slider.value/slider.max*100)+'%')
    get('level').textContent = levels[effort]
    menu.firstElementChild.textContent = model.name
    for(const button of buttons){
      button.firstElementChild.textContent = model.name
      button.lastElementChild.textContent = levels[effort]
      button.setAttribute('aria-label','Chọn mô hình, '+model.name+', mức '+levels[effort])
    }
    list.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed', b.dataset.model===model.id))
  }
  function change(model, level) {
    select(model, level)
    try { localStorage.setItem('cutflow.ai', JSON.stringify(value())) } catch {}
    onChange()
  }
  function showList(open) {
    power.hidden = open
    list.hidden = !open
    const target = open ? list.querySelector('[aria-pressed=true]') : menu
    target.focus({preventScroll:true})
  }
  function close() {
    panel.hidden = true
    trigger?.setAttribute('aria-expanded','false')
  }
  for(const model of models){
    const option = document.createElement('button')
    option.dataset.model = model.id
    option.textContent = model.name
    option.onclick = ()=>{
      if(current!==model)change(model, model.initial)
      showList(false)
    }
    list.append(option)
  }
  for(const button of buttons)button.onclick = ()=>{
    if(!panel.hidden && trigger===button)return close()
    close()
    trigger = button
    trigger.parentElement.append(panel)
    trigger.setAttribute('aria-expanded','true')
    panel.hidden = false
    showList(false)
  }
  menu.onclick = ()=>showList(true)
  slider.oninput = ()=>change(current, Object.keys(levels)[slider.value])
  get('fast').onclick = ()=>change(current,'low')
  get('reset-effort').onclick = ()=>change(current,current.initial)
  function dismiss(e) {
    if(!panel.hidden && !trigger.parentElement.contains(e.target))close()
  }
  document.addEventListener('pointerdown',dismiss)
  document.addEventListener('focusin',dismiss)
  root.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||panel.hidden)return
    e.preventDefault()
    if(!list.hidden)return showList(false)
    close()
    trigger.focus()
  })
  get('writer').addEventListener('close',close)
  get('preferences').addEventListener('close',close)
  function restore(settings) {
    const model = models.find(m=>m.id===settings?.model) || models.find(m=>m.provider===settings?.engine)
    select(model || models[0], settings?.effort)
  }
  let saved
  try { saved = JSON.parse(localStorage.getItem('cutflow.ai')) } catch {}
  restore(saved)
  return {
    value, restore, name:()=>current.name,
    lock(reason) {
      if(reason)close()
      buttons.forEach(b=>{
        b.disabled = !!reason
        b.title = reason || 'Chọn mô hình và mức suy luận'
      })
    }
  }
}
