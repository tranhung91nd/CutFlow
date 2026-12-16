window.createCutConsole = function (element, call, onExit, events=window) {
  let terminal, fitter, active = false

  function fit() {
    if (element.clientWidth && element.clientHeight) fitter?.fit()
  }
  const observer = new ResizeObserver(fit)

  function send(text) {
    if (!active || !text) return
    const target = terminal
    return call('keys', {text}).catch(() => {
      if (active && terminal === target) target.writeln('\r\nKhông gửi được nội dung đến phiên AI.')
    })
  }

  function paste(value) {
    if (!active) return
    let text = String(value).replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '')
    if (!text) return
    // A startup or approval prompt may not yet interpret bracketed newlines as text.
    if (!terminal.modes.bracketedPasteMode) text = text.replace(/[\t\n]+/g, ' ')
    terminal.focus()
    return send('\x1b[200~' + text + '\x1b[201~')
  }

  element.addEventListener('paste', event => {
    if (!active || !event.clipboardData) return
    event.preventDefault()
    event.stopPropagation()
    paste(event.clipboardData.getData('text/plain'))
  }, true)

  events.cutTerminalData = base64 => {
    if (active) terminal.write(Uint8Array.from(atob(base64), ch => ch.charCodeAt(0)))
  }
  events.cutTerminalExit = status => {
    if (!active) return
    active = false
    observer.disconnect()
    terminal.options.disableStdin = true
    onExit(status)
  }

  async function start(choice, config) {
    if (active) throw new Error('Hãy đóng phiên AI hiện tại trước.')
    terminal?.dispose()
    terminal = new window.Terminal({
      fontFamily: 'Menlo, monospace', fontSize: 13, lineHeight: 1.35, cursorBlink: true,
      scrollback: 6000, minimumContrastRatio: 4.5,
      theme: {
        background: '#101424', foreground: '#e7eafa', cursor: '#c6b5ff',
        cursorAccent: '#101424', selectionBackground: '#514772',
        blue: '#83b2ff', magenta: '#caadff', cyan: '#75dfeb', green: '#82e4bd',
        red: '#ff929d', yellow: '#f5d596', brightBlack: '#959cb8'
      }
    })
    fitter = new window.FitAddon.FitAddon()
    terminal.loadAddon(fitter)
    terminal.open(element)
    fit()
    terminal.attachCustomKeyEventHandler(event => {
      if (!event.metaKey) return true
      if (event.type === 'keydown' && event.key.toLowerCase() === 'a') {
        event.preventDefault()
        terminal.selectAll()
      }
      return false
    })
    terminal.onData(send)
    terminal.onResize(({cols, rows}) => {
      if (active) call('resize', {cols, rows}).catch(() => {})
    })
    active = true
    try {
      await call('start', {cols: terminal.cols, rows: terminal.rows, ...choice, config})
      if (active) {
        observer.observe(element)
        terminal.focus()
      }
    } catch (error) {
      active = false
      terminal.dispose()
      terminal = fitter = null
      throw error
    }
  }

  return {
    start, paste, fit, focus() { terminal?.focus() },
    async stop() { if (active) await call('stop') },
    get active() { return active }
  }
}
