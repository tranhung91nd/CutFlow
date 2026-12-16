window.initLibrary = (root, call, useSource, local) => {
  const events = local?.events || window
  const shelf = document.createElement('dialog')
  shelf.id = 'cf-shelf'
  shelf.setAttribute('aria-labelledby', 'shelf-title')
  shelf.innerHTML = `
    <div class="cf-heading">
      <h2 id="shelf-title">Kho video <span id="shelf-count"></span></h2>
      <button class="cf-icon" id="shelf-close" aria-label="Đóng kho video"><i data-lucide="x" aria-hidden="true"></i></button>
    </div>
    <div id="shelf-list">
      <div id="shelf-tabs" role="group" aria-label="Loại video">
        <button id="shelf-sources" aria-pressed="true"><i data-lucide="folder-open" aria-hidden="true"></i>Kho video nguồn</button>
        <button id="shelf-outputs" aria-pressed="false"><i data-lucide="clapperboard" aria-hidden="true"></i>Kho video đã dựng</button>
      </div>
      <div id="shelf-tools">
        <input type="search" id="shelf-search" aria-label="Tìm video" placeholder="Tìm video, nhóm…">
        <select id="shelf-groups" aria-label="Lọc theo nhóm"></select>
        <button class="cf-button" id="shelf-refresh" aria-label="Làm mới" title="Làm mới"><i data-lucide="rotate-cw" aria-hidden="true"></i></button>
        <button class="cf-button cf-main" id="shelf-add" aria-expanded="false" aria-controls="shelf-import"><i data-lucide="plus" aria-hidden="true"></i>Thêm video</button>
      </div>
      <div id="shelf-import" hidden>
        <input id="shelf-group" list="shelf-names" aria-label="Tên nhóm (không bắt buộc)" placeholder="Chọn hoặc nhập tên nhóm (tùy chọn)">
        <datalist id="shelf-names"></datalist>
        <input id="shelf-files" type="file" accept=".mp4,.mov,.m4v,.webm,.avi,.mkv" multiple hidden>
        <button class="cf-button" id="shelf-pick"><i data-lucide="upload" aria-hidden="true"></i>Chọn tệp</button>
      </div>
      <small id="shelf-recent" hidden>5 bản dựng gần nhất</small>
      <p id="shelf-status" role="status"></p>
      <div id="shelf-grid"></div>
    </div>
    <div id="shelf-detail" hidden>
      <button id="shelf-back">← Tất cả video</button>
      <video id="shelf-movie" controls playsinline></video>
      <h3 id="shelf-name"></h3>
      <small id="shelf-meta"></small>
      <p id="shelf-error" role="status"></p>
      <div id="shelf-actions">
        <a class="cf-button" id="shelf-download" hidden><i data-lucide="download" aria-hidden="true"></i>Tải xuống</a>
        <button class="cf-button" id="shelf-finder">Xem trong Finder</button>
        <button class="cf-button" id="shelf-player">Mở bằng trình phát</button>
        <button class="cf-button cf-main" id="shelf-use">Dùng làm nguồn</button>
      </div>
    </div>`
  root.append(shelf)
  window.lucide?.createIcons()
  const el = id => shelf.querySelector('#shelf-' + id)
  const movie = el('movie'), grid = el('grid'), search = el('search')
  const groups = el('groups'), add = el('add'), download = el('download')
  let items = [], active = null, request = 0, sources = true, choose = useSource
  const status = text => { el(active ? 'error' : 'status').textContent = text }
  const norm = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
  const groupOf = item => item.group || item.project || ''
  const info = item => [groupOf(item), new Date(item.modified * 1000).toLocaleDateString('vi-VN')].filter(Boolean).join(' · ')
  const lazy = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue
      lazy.unobserve(target)
      call('preview', {id: target.dataset.id}).then(({duration, poster}) => {
        if (poster) target.querySelector('img').src = poster
        if (duration) {
          const seconds = Math.round(duration)
          target.querySelector('time').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
        }
      }).catch(() => {}) // A missing thumbnail does not prevent opening the video.
    }
  }, {root: grid, rootMargin: '100px'})

  function filter() {
    const query = norm(search.value.trim())
    let count = 0
    for (const card of grid.children) {
      card.hidden = !card.dataset.query.includes(query) || (groups.value && card.dataset.group !== groups.value)
      if (!card.hidden) count++
    }
    el('count').textContent = count < items.length ? count + ' / ' + items.length : items.length
    status(count ? '' : items.length ? 'Không tìm thấy video phù hợp.' : sources ? 'Chưa có video nguồn. Chọn “Thêm video” để đưa tệp vào kho.' : 'Chưa có video đã dựng.')
    grid.scrollTop = 0
  }

  function back() {
    active = null
    movie.pause()
    movie.removeAttribute('src')
    movie.load()
    download.hidden = true
    download.removeAttribute('href')
    el('detail').hidden = true
    el('list').hidden = false
    status('')
  }

  async function play(item) {
    active = item
    el('list').hidden = true
    el('detail').hidden = false
    el('name').textContent = item.name
    el('meta').textContent = info(item) + ' · ' + (item.bytes / 1048576).toFixed(1) + ' MB'
    el('use').disabled = true
    status('')
    try {
      const url = await call('movie', {id:item.id})
      if (active !== item) return
      movie.src = url
      download.href = url
      download.download = item.name
      download.hidden = false
      el('use').disabled = false
      movie.play().catch(() => {})
    } catch { if (active === item) status('Không mở được video. Hãy quay lại kho và làm mới danh sách.') }
  }

  events.cutShowLibrary = async (id, callback) => {
    choose = callback || useSource
    el('use').textContent = callback ? 'Chọn video' : 'Dùng làm nguồn'
    root.querySelector('#cf-video')?.pause()
    root.querySelector('#cf-ai-video')?.pause()
    if (root.querySelector('#cf-listen .cf-pause:not([hidden])')) root.querySelector('#cf-listen').click()
    back()
    if (!shelf.open) shelf.showModal()
    return switchTab(!id, id)
  }

  function importing(open) {
    el('import').hidden = !open
    add.setAttribute('aria-expanded', open)
    if (open) {
      el('group').value = groups.value
      el('group').focus()
    }
  }

  function switchTab(showSources, id) {
    sources = showSources
    el('sources').setAttribute('aria-pressed', sources)
    el('outputs').setAttribute('aria-pressed', !sources)
    search.placeholder = sources ? 'Tìm video, nhóm…' : 'Tìm video, dự án…'
    search.value = ''
    groups.hidden = !sources
    el('recent').hidden = sources
    add.hidden = !sources || !local?.upload
    importing(false)
    return load(id, '')
  }

  async function load(id, group = groups.value) {
    const token = ++request
    lazy.disconnect()
    items = []
    grid.replaceChildren()
    groups.replaceChildren(new Option('Tất cả nhóm', ''))
    el('names').replaceChildren()
    el('count').textContent = ''
    if (!call) return status('Mở CutFlow AI.command trên Mac để xem kho video trên máy.')
    status('Đang đọc kho video…')
    try {
      const rows = await call(sources ? 'sources' : 'library')
      if (token !== request) return
      items = sources ? rows : rows.slice(0, 5)
      if (sources) {
        const names = [...new Set(items.map(groupOf).filter(Boolean))].sort((a,b) => a.localeCompare(b,'vi'))
        for (const name of names) {
          groups.add(new Option(name, name))
          el('names').append(new Option(name, name))
        }
        if (names.includes(group)) groups.value = group
      }
      for (const item of items) {
        const card = document.createElement('button')
        card.className = 'shelf-card'
        card.dataset.id = item.id
        card.dataset.group = groupOf(item)
        card.dataset.query = norm(card.dataset.group + ' ' + item.name)
        card.innerHTML = '<span><img alt=""><time></time></span><b></b><small></small>'
        card.querySelector('b').textContent = item.name
        card.querySelector('small').textContent = info(item)
        card.onclick = () => play(item)
        grid.append(card)
        lazy.observe(card)
      }
      filter()
      const selected = id === '@latest' ? items[0] : items.find(row => row.id === id || row.name === id)
      if (selected) await play(selected)
    } catch { if (token === request) status('Không đọc được kho video. Hãy thử làm mới.') }
  }
  el('sources').onclick = () => switchTab(true)
  el('outputs').onclick = () => switchTab(false)
  add.onclick = () => importing(el('import').hidden)
  el('pick').onclick = () => el('files').click()
  el('files').onchange = async e => {
    const files = [...e.target.files], group = el('group').value.trim(), token = request
    e.target.value = ''
    if (!files.length) return
    el('pick').disabled = true
    let failed = 0
    for (const file of files) {
      if (token === request && !active) status('Đang thêm ' + file.name + '…')
      try {
        const key = await local.upload(file)
        await call('importSource', {key, name:file.name, group})
      } catch { failed++ }
    }
    el('pick').disabled = false
    if (token !== request || active) return
    if (!failed) importing(false)
    search.value = ''
    await load(null, group)
    if (failed && token + 1 === request) status('Không thêm được ' + failed + '/' + files.length + ' tệp. Hãy kiểm tra định dạng video.')
  }
  groups.onchange = filter
  search.oninput = filter
  movie.onerror = () => { if (active) status('Không xem được trong CutFlow. Hãy mở bằng trình phát trên Mac.') }
  el('use').onclick = async () => {
    movie.pause()
    try {
      await choose({...active, size:active.bytes, url:movie.src})
      shelf.close()
    } catch { status('Không dùng được video này. Hãy kiểm tra lại tệp trong Finder.') }
  }
  el('finder').onclick = () => call('reveal', {id:active.id}).catch(() => status('Không tìm thấy tệp trong Finder.'))
  el('player').onclick = () => {
    movie.pause()
    call('playNative', {id:active.id}).catch(() => status('Không mở được trình phát trên Mac.'))
  }
  el('back').onclick = back
  el('close').onclick = () => shelf.close()
  shelf.onclose = () => { ++request; lazy.disconnect(); back() }
  el('refresh').onclick = () => load()
  root.querySelector('#cf-shelf-open').onclick = () => events.cutShowLibrary()
}
