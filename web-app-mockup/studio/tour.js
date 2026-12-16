window.createTourSource=function(el,call,refreshWriter){
  const url=el('tour-url'),read=el('tour-read'),clear=el('tour-clear'),pick=el('tour-pick'),file=el('tour-file')
  const preview=el('tour-preview'),source=el('tour-text'),status=el('tour-status')
  const product=el('product'),placeholder=product.placeholder
  let request=0,fileName=''
  el('tour').hidden=false

  function pageText(html){
    // Parse in an inert template. Only plain text ever reaches the editor.
    const template=document.createElement('template')
    template.innerHTML=html
    const doc=template.content
    const title=doc.querySelector('title')?.textContent.trim()||''
    doc.querySelectorAll('script,style,noscript,iframe,svg,template,nav,footer,[role=navigation],form[role=search],.breadcrumb,.related,.related-tours,.related-posts,.share,.menu,.reviews,.sidebar').forEach(n=>n.remove())
    doc.querySelectorAll('.modal,[role=dialog],.left-sidebar,.right-sidebar,.product-slider,.tour_related,.related-products,.product-related,.related-tours,.comment_main_box,#rating').forEach(n=>n.remove())
    const h1=doc.querySelector('h1')
    const product=h1?.closest('.tour-detail,.tour_detail,.product,.product-info,article,#content')
    const main=doc.querySelector('main,[role=main]')||(product?.textContent.trim().length>300?product:doc)
    const heading=h1?.textContent.trim()||title
    if(/^(đăng nhập|sign in|log in)\b/i.test(heading)||main.querySelector('input[type=password]')&&main.textContent.trim().length<600)
      throw Error('Trang này yêu cầu đăng nhập.')
    if(/^(just a moment|access denied|404\b|403\b|page not found)/i.test(title))
      throw Error('Trang không tồn tại hoặc đang chặn truy cập.')
    main.querySelectorAll('title,header:not(article header),aside,button,[hidden],form input,form select').forEach(n=>n.remove())
    for(const block of main.querySelectorAll('[role=tabpanel],.tabs,.description,.tab-content')){
      const key=block.textContent.replace(/\s+/g,' ').trim()
      if(key.length<250)continue
      if(block.previousElementSibling?.textContent.replace(/\s+/g,' ').trim()===key)block.remove()
    }
    main.querySelectorAll('br,div,p,li,section,article,h1,h2,h3,h4,h5,h6,dt,dd,tr').forEach(n=>n.before('\n'))
    main.querySelectorAll('td,th').forEach(n=>n.before('  '))
    const lines=main.textContent.split(/\n/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean)
    if(heading&&!lines.includes(heading))lines.unshift(heading)
    return lines.join('\n')
  }
  function reset(){
    request++
    fileName=''
    source.value=''
    preview.open=false
    preview.hidden=status.hidden=true
    clear.hidden=!url.value
    product.placeholder=url.value.trim()?'Có thể để trống khi dùng link':placeholder
    read.disabled=pick.disabled=el('write').disabled=false
    read.textContent='Đọc link'
  }
  async function load(){
    const link=url.value.trim()
    if(!link){url.focus();return false}
    return readSource(()=>call('readTour',{url:link}),read,'Đã đọc chương trình.')
  }
  async function loadFile(picked){
    if(url.value){url.value='';reset()}
    fileName=picked.name
    clear.hidden=false
    product.placeholder='Có thể để trống khi dùng file chương trình'
    return readSource(()=>window.cutflowLocal.tourFile(picked),pick,'Đã đọc tệp '+picked.name+'.')
  }
  async function readSource(fetch,button,done){
    const id=++request
    preview.hidden=true
    read.disabled=pick.disabled=el('write').disabled=true
    const label=button.lastChild.textContent
    button.lastChild.textContent='Đang đọc…'
    status.hidden=true
    try{
      const result=await fetch()
      if(id!==request)return false
      const text=(result.kind==='html'?pageText(result.content):result.content).trim()
      if(text.length<60)throw Error('Không tìm thấy đủ nội dung chương trình trên trang này.')
      source.value=text.slice(0,source.maxLength)
      preview.open=false
      const clipped=text.length>source.maxLength
      status.textContent=clipped?'Đã lấy 20.000 ký tự đầu. Kiểm tra lại lịch trình và giá trước khi viết.':done+' Bạn có thể kiểm tra lại trước khi viết.'
      status.classList.remove('error')
      return true
    }catch(e){
      if(id!==request)return false
      source.value=''
      status.textContent=e.message.includes('dán nội dung')?e.message:e.message+' Bạn có thể dán nội dung tour bên dưới.'
      status.classList.add('error')
      preview.open=true
      return false
    }finally{
      if(id===request){
        read.disabled=pick.disabled=el('write').disabled=false
        button.lastChild.textContent=label
        if(button===read)read.textContent='Đọc lại'
        status.hidden=preview.hidden=false
        refreshWriter()
      }
    }
  }
  url.oninput=reset
  url.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();read.click()}}
  read.onclick=load
  pick.onclick=()=>file.click()
  file.onchange=()=>{const picked=file.files[0];file.value='';if(picked)loadFile(picked)}
  clear.onclick=()=>{url.value='';url.dispatchEvent(new Event('input',{bubbles:true}));url.focus()}
  source.oninput=()=>{status.hidden=true}
  return {
    get text(){return source.value.trim()},
    get linked(){return !!url.value.trim()||!!fileName},
    load
  }
}
