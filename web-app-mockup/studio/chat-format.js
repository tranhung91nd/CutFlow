window.formatChatText = function (text) {
  const out = document.createDocumentFragment()
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n')
  const node = (tag, value = '') => {
    const el = document.createElement(tag)
    el.textContent = value
    return el
  }

  function link(label, raw) {
    const path = raw.trim().replace(/^<(.*)>$/, '$1')
    if (/^https?:\/\//i.test(path)) {
      try {
        const url = new URL(path)
        if (!url.username && !url.password) {
          const a = node('a', label || url.href)
          a.href = url.href
          a.target = '_blank'
          a.rel = 'noopener noreferrer'
          return a
        }
      } catch {}
    }
    const span = node('span', label || path)
    span.title = path
    if (!/^[a-z][\w+.-]*:/i.test(path) || /^(?:file:|sandbox:|[a-z]:[\\/])/i.test(path)) {
      try { span.title = decodeURIComponent(path) } catch {}
      const name = span.title.split(/[\\/]/).pop()
      if (name && !label.includes(name)) span.textContent = label ? label + ' · ' + name : name
    }
    return span
  }

  function inline(parent, line) {
    const token = /`([^`]+)`|\*\*(.+?)\*\*|!?\[([^\[\]]*)\]\(((?:[^()]|\([^()]*\))*)\)/g
    let pos = 0
    for (const match of line.matchAll(token)) {
      parent.append(line.slice(pos, match.index))
      const [, code, bold, label, href] = match
      if (code) parent.append(node('code', code))
      else if (bold) parent.append(inline(node('strong'), bold))
      else parent.append(link(label, href))
      pos = match.index + match[0].length
    }
    parent.append(line.slice(pos))
    return parent
  }

  function block(source, language) {
    const pre = node('pre'), button = node('button', 'Sao chép'), code = node('code', source)
    button.type = 'button'
    if (language) code.dataset.language = language
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(source)
        button.textContent = 'Đã sao chép'
      } catch {
        window.getSelection()?.selectAllChildren(code)
        button.textContent = 'Nhấn ⌘C hoặc Ctrl+C'
      }
      setTimeout(() => { button.textContent = 'Sao chép' }, 2000)
    }
    pre.append(button, code)
    return pre
  }

  const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(s => s.trim())
  const row = (group, line, tag) => {
    const tr = node('tr')
    for (const cell of cells(line)) tr.append(inline(node(tag), cell))
    group.append(tr)
  }
  let paragraph, list
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fence = line.match(/^\s*(```+|~~~+)[ \t]*([\w.+#-]*)\s*$/)
    const title = line.match(/^\s*#{1,6}\s+(.+)$/)
    const item = line.match(/^\s*(?:[-+*]|(\d+)[.)])\s+(.+)$/)
    if (!line.trim()) {
      paragraph = list = null
      continue
    }
    if (fence && i + 1 < lines.length) {
      const start = ++i
      const close = new RegExp('^\\s*' + fence[1][0] + '{' + fence[1].length + ',}\\s*$')
      while (i < lines.length && !close.test(lines[i])) i++
      out.append(block(lines.slice(start, i).join('\n'), fence[2]))
    } else if (title) {
      out.append(inline(node('h4'), title[1]))
    } else if (item) {
      const tag = item[1] ? 'ol' : 'ul'
      if (list?.localName !== tag) {
        list = node(tag)
        if (item[1]) list.start = Number(item[1])
        out.append(list)
      }
      list.append(inline(node('li'), item[2]))
      paragraph = null
      continue
    } else if (line.includes('|') && lines[i+1]?.includes('|') && cells(lines[i+1]).every(s => /^:?-{3,}:?$/.test(s))) {
      const table = node('table')
      row(table.createTHead(), line, 'th')
      const body = table.createTBody()
      i++
      while (lines[i+1]?.includes('|')) row(body, lines[++i], 'td')
      out.append(table)
    } else {
      if (!paragraph) out.append(paragraph = node('p'))
      else paragraph.append(node('br'))
      inline(paragraph, line)
      list = null
      continue
    }
    paragraph = list = null
  }
  return out
}
