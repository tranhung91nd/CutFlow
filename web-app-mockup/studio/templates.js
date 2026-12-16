window.cutflowTemplates=(()=>{
  const tour='Du lịch',head='Talking Head',estate='Bất động sản',review='Review',other='Sáng tạo'
  const list=[
    [tour,'du-lich-1-vang-navy','Vàng Navy','Tiêu đề vàng trên nền xanh đậm, hợp với hành trình và du thuyền.'],
    [tour,'du-lich-2-nhip-tiktok','Nhịp TikTok','Cắt nhanh theo nhạc, nhấn tên điểm đến bằng chữ lớn.'],
    [tour,'du-lich-3-kinh-mo','Kính Mờ','Tên điểm đến trên thẻ kính mờ, giữ khoảng trống cho phong cảnh.'],
    [tour,'tour-ad-vertical','Quảng cáo tour','Giới thiệu điểm đến, trải nghiệm và lời mời đặt tour trong khung dọc.'],
    [tour,'itinerary-overlay-video','Chèn lịch trình','Chèn ngày và địa danh lên video, giữ nguyên âm thanh gốc.'],
    [tour,'tour-itinerary-video','Lịch trình tour','Dựng ngang theo từng ngày, kèm địa danh và lời thuyết minh.'],
    [head,'noi-1-studio-trang-do','Studio Trắng Đỏ','Chữ đỏ nổi bật, thẻ thông tin và bố cục kiểu studio.'],
    [head,'noi-2-nhip-nhanh','Nhịp Nhanh','Chuyển cỡ cảnh nhanh, nhấn theo từng ý của người nói.'],
    [head,'noi-3-do-hoa-dong','Đồ Họa Động','Minh họa lời nói bằng biểu tượng và đồ họa chuyển động.'],
    [head,'noi-4-phu-de-karaoke','Phụ Đề Karaoke','Làm nổi từng từ đúng lúc người dẫn nói.'],
    [head,'noi-5-hanta','Hanta','Dòng dẫn trắng nghiêng, từ khóa vàng đậm, giữ sáng khung hình.'],
    [head,'noi-6-the-vang','Thẻ Vàng','Chữ đen nổi bật trên thẻ vàng, kèm nhãn thông tin.'],
    [head,'noi-7-talking-head-neon','Talking Head Neon','Chữ trắng đậm, chữ nghiêng xanh ngọc và 8 icon theo lời nói.'],
    [head,'talking-head-v1','Talking Head Glow','Chữ hồng phát sáng theo từng từ, chữ sau người và đồ họa.'],
    [head,'motion-graphics','Motion Graphics','Chữ nghiêng phát sáng xanh, đồ họa và khung hình người nói.'],
    [estate,'thuy-ngan-review-bds','Review BĐS sang trọng','Kết hợp người dẫn, cảnh trên cao, sa bàn và bản đồ 3D.'],
    [estate,'chuyen-gia-bds','Chuyên gia BĐS','Chữ vàng theo nhịp nói và ảnh kiểu Polaroid.'],
    [estate,'review-bds','Review BĐS Mint','Chữ xanh bạc hà, số vàng 3D và thông tin vị trí.'],
    [estate,'bds-geography','BĐS bản đồ Geolayer','Đường phát sáng, vùng tô, ghim vị trí và nhãn trên bản đồ.'],
    [estate,'geography-bds','BĐS Geolayer và thẻ kem','Người dẫn, bản đồ vệ tinh và thẻ giá màu kem.'],
    [estate,'bds-location-tech','BĐS vị trí công nghệ','Theo chân người dẫn tại dự án, kết hợp bản đồ và thẻ kính.'],
    [estate,'bds-luxury-review','BĐS nhà mẫu sang trọng','Chữ trong suốt, khung xanh ngọc và mặt bằng căn hộ.'],
    [estate,'bds-premium-tour','Tour BĐS Premium','Tham quan nội thất, xen bảng giá và bản đồ.'],
    [review,'reviewapp2-datct','Review App Xanh','Cảnh quay màn hình, khung sóng đen và chữ chuyển sắc xanh.'],
    [review,'review-app-datct','Review App AI','Logo sau người dẫn, chữ vàng và khung quay ứng dụng.'],
    [review,'product-review','Review sản phẩm','Nền kem, điểm nhấn cam và thẻ giới thiệu sản phẩm.'],
    [other,'tutorial-reel','Claude Tutorial','Minh họa cách gõ lệnh, mở clip và ghép lưới video.'],
    [other,'storytelling','Storytelling Collage','Kể chuyện bằng ảnh cắt dán, chữ chuyển động và họa tiết giấy.'],
    [other,'ranking-list','Bảng xếp hạng','Đưa từng thẻ vào bảng xếp hạng S đến D theo lời người dẫn.'],
    [other,'vox-sach','Giới thiệu sách VOX','Phong cách giấy xé, ảnh cổ điển và chữ máy đánh theo thuyết minh.'],
    ['Tự do','reference-video-editor','Theo video tham chiếu','Chọn một video riêng để AI học bố cục, kiểu chữ, hiệu ứng và nhịp cắt.'],
    [head,'noi-8-talking-head-vfx','Talking Head VFX tương tác','Quả cầu sáng bám theo bàn tay, hiệu ứng đổi trang phục và hình minh họa xuất hiện theo lời kể trong video Hà Nội.']
  ]
  return list.map(([group,id,name,desc],index)=>{
    const reference=id==='reference-video-editor'
    const imported=group!==tour&&!id.startsWith('noi-')
    const talking=group!==tour&&!['bds-geography','tutorial-reel','vox-sach'].includes(id)
    const path='studio/'+(id==='noi-7-talking-head-neon'?id:'demo-'+id)
    return {group,id,name,desc,index,reference,imported,talking,poster:reference?'':path+'.webp',video:reference?'':path+'.mp4'}
  })
})()

window.createTemplateLibrary=({el,openDialog,selected,isTalking,choose})=>{
  const list=window.cutflowTemplates
  const library=el('library'),catalog=el('catalog'),filters=el('filters'),search=el('template-query')
  const demo=el('template-demo'),player=el('template-player')
  const fold=text=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
  const categories=['Tất cả',...new Set(list.filter(s=>!s.reference).map(s=>s.group))]
  const reference=list.find(s=>s.reference)
  const mode=s=>(s.reference?isTalking():s.talking)?'Talking Head':'Video quảng cáo'
  let group=categories[0],preview,dragId=null
  filters.innerHTML=categories.map(c=>'<button>'+c+'</button>').join('')
  const ORDER='cutflow.templateOrder'
  const readOrder=()=>{try{return JSON.parse(localStorage.getItem(ORDER))||[]}catch{return []}}
  const hint=document.createElement('div')
  hint.className='cf-order-hint'
  hint.innerHTML='Kéo thả mẫu để đưa mẫu bạn thích lên đầu. <button type="button">Về thứ tự mặc định</button>'
  filters.after(hint)
  const reset=hint.querySelector('button')
  reset.onclick=()=>{try{localStorage.removeItem(ORDER)}catch{};draw()}
  const featured=['noi-7-talking-head-neon','noi-8-talking-head-vfx','talking-head-v1','noi-5-hanta','noi-6-the-vang']
  function sorted(items){
    const current=selected(),saved=readOrder()
    const priority=s=>s===current?0:s.group===current.group?1:s.talking===isTalking()?2:3
    const rank=s=>priority(s)*100+(featured.includes(s.id)?featured.indexOf(s.id):s.index+featured.length)
    const key=s=>{const i=saved.indexOf(s.id);return i<0?saved.length+rank(s):i}
    return items.sort((a,b)=>key(a)-key(b))
  }

  function draw(){
    const query=fold(search.value.trim())
    const matches=s=>fold([s.name,s.group,s.desc,s.id,mode(s)].join(' ')).includes(query)
    const items=list.filter(s=>!s.reference&&(group===categories[0]||s.group===group)&&matches(s))
    const current=selected()
    sorted(items)
    reset.hidden=!readOrder().length
    for(const button of filters.children)button.setAttribute('aria-pressed',button.textContent===group)
    el('reference-choice').hidden=group!==categories[0]||!matches(reference)
    el('empty-templates').hidden=!!items.length||!el('reference-choice').hidden
    catalog.innerHTML=items.map(s=>{
      const active=s===current
      return '<article class="cf-tile'+(active?' chosen':'')+'" draggable="true" data-id="'+s.id+'">'+
        '<button class="cf-tile-art" data-play="'+s.index+'" aria-label="Xem mẫu '+s.name+'">'+
        '<img loading="lazy" alt="" src="'+s.poster+'"><span class="cf-play-demo"><i data-lucide="play"></i></span>'+
        (group===categories[0]&&s.group!==mode(s)?'<span class="cf-genre">'+s.group+'</span>':'')+'</button>'+
        '<div class="cf-tile-name"><strong>'+s.name+'</strong><small>Hợp với '+mode(s)+'</small></div>'+
        '<button class="cf-tile-use" aria-pressed="'+active+'" data-apply="'+s.index+'" aria-label="Dùng mẫu '+s.name+'">'+
        (active?'<i data-lucide="check"></i>Đang dùng':'Dùng mẫu này')+'</button></article>'
    }).join('')
    globalThis.lucide?.createIcons({attrs:{width:16,height:16}})
  }
  function unmark(){for(const t of catalog.querySelectorAll('.drop-before,.drop-after,.dragging'))t.classList.remove('drop-before','drop-after','dragging')}
  catalog.ondragstart=e=>{
    const tile=e.target.closest?.('.cf-tile')
    if(!tile)return
    dragId=tile.dataset.id
    e.dataTransfer.effectAllowed='move'
    e.dataTransfer.setData('text/plain',dragId)
    tile.classList.add('dragging')
  }
  catalog.ondragover=e=>{
    if(!dragId)return
    e.preventDefault()
    const tile=e.target.closest('.cf-tile')
    for(const t of catalog.querySelectorAll('.drop-before,.drop-after'))t.classList.remove('drop-before','drop-after')
    if(!tile||tile.dataset.id===dragId)return
    const box=tile.getBoundingClientRect()
    tile.classList.add(e.clientX>box.left+box.width/2?'drop-after':'drop-before')
  }
  catalog.ondrop=e=>{
    e.preventDefault()
    const tile=e.target.closest('.cf-tile')
    const after=tile?.classList.contains('drop-after')
    if(dragId&&tile&&tile.dataset.id!==dragId){
      const order=sorted(list.filter(s=>!s.reference)).map(s=>s.id).filter(id=>id!==dragId)
      order.splice(order.indexOf(tile.dataset.id)+(after?1:0),0,dragId)
      try{localStorage.setItem(ORDER,JSON.stringify(order))}catch{}
      const top=el('template-scroll').scrollTop
      draw()
      el('template-scroll').scrollTop=top
    }
    dragId=null
    unmark()
  }
  catalog.ondragend=()=>{dragId=null;unmark()}

  function apply(s){
    if(demo.open)demo.close()
    library.close()
    choose(s.index)
  }
  el('all').onclick=()=>{
    group=categories[0]
    search.value=''
    draw()
    el('template-scroll').scrollTop=0
    openDialog('library')
    el('template-scroll').scrollTop=0
  }
  filters.onclick=e=>{
    const button=e.target.closest('button')
    if(button){group=button.textContent;draw();el('template-scroll').scrollTop=0}
  }
  search.oninput=()=>{draw();el('template-scroll').scrollTop=0}
  el('reference-choice').onclick=()=>apply(reference)
  const versions=el('neon-versions')
  function play(original){
    versions.firstElementChild.setAttribute('aria-pressed',!original)
    versions.lastElementChild.setAttribute('aria-pressed',original)
    player.src=original?'studio/talking-head-neon.mp4':preview.video
    player.poster=original?'studio/talking-head-neon.webp':preview.poster
    el('template-info').textContent=original?'Demo của tool gốc. Khi dựng, CutFlow dùng bộ chữ và icon đã duyệt cho Topas Neon.':preview.desc
    player.play().catch(()=>{})
  }
  versions.firstElementChild.onclick=()=>play(false)
  versions.lastElementChild.onclick=()=>play(true)
  catalog.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.hasAttribute('data-apply'))return apply(list[button.dataset.apply])
    preview=list[button.dataset.play]
    el('template-label').textContent=preview.name
    el('template-mode').textContent=mode(preview)
    versions.hidden=preview.id!=='noi-7-talking-head-neon'
    player.classList.toggle('landscape',preview.id==='tour-itinerary-video')
    openDialog('template-demo')
    play(false)
  }
  el('template-apply').onclick=()=>apply(preview)
  demo.onclose=()=>{player.pause();player.removeAttribute('src');player.load()}
}
