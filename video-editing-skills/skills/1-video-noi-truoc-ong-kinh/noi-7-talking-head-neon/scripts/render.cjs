const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { execFileSync } = require('node:child_process')
const { chromium } = require('playwright-core')

const library = process.env.CUTFLOW_NEON || path.resolve(__dirname, '../../../../../template-assets/Talking Head Neon')
const icons = path.join(__dirname, '../assets/icon')
const fps = 30

function resources() {
  const effects = fs.readFileSync(path.join(library, 'panel/effects.js'), 'utf8')
  if (createHash('sha256').update(effects).digest('hex') !== '56a7b3bb100d6a9084d5c7ab6a5bff50439de9f263cff1c10e8a95693fbccf9c')
    throw Error('Mã hiệu ứng Neon đã thay đổi. Kiểm tra lại bản panel trong thư mục tài nguyên.')
  const font = name => fs.readFileSync(path.join(library, name), 'base64')
  const fonts = { AvoB: font('panel/fonts/AvoB.ttf'), NeonSerif: font('DejaVuSerif-BoldItalic.ttf') }
  const svg = {}
  for (const file of fs.readdirSync(icons).filter(name => name.endsWith('.svg')))
    svg[path.basename(file, '.svg')] = fs.readFileSync(path.join(icons, file), 'base64')
  return { effects, fonts, svg }
}

async function prepare({ fonts, svg, cues }) {
  for (const [family, data] of Object.entries(fonts)) {
    const face = new FontFace(family, Uint8Array.from(atob(data), c => c.charCodeAt(0)))
    document.fonts.add(await face.load())
  }
  const images = {}
  for (const [name, data] of Object.entries(svg)) {
    const img = new Image()
    img.src = 'data:image/svg+xml;base64,' + data
    await img.decode()
    images[name] = img
  }

  const layers = cues.map((cue, i) => {
    const { start, end, title, words, emphasis, icon } = cue
    const x = cv.width / 2
    const y = (cue.y ?? (cv.width > cv.height ? 0.62 : 0.68)) * cv.height
    const base = { x: x/K, y: y/K, t0: start, t1: end, shadow: 100, extrude: false, track: 0 }
    function fitted(text, font, size, stretch) {
      ctx.font = (size * K) + 'px ' + font
      return Math.min(size, size * cv.width * 0.84 / (ctx.measureText(text).width * stretch))
    }
    const text = title.toUpperCase()
    const bold = { ...base, id: 'a'+i, font: 'AvoB', text, anim: 'word', wt: words,
      size: fitted(text, 'AvoB', cue.titleSize ?? 117, 1), c1: '#ffffff', c2: '#ffffff', glow: '#0c2036', glowAmt: 94 }
    const items = [bold]
    if (emphasis) {
      const accent = { ...base, font: 'NeonSerif', text: emphasis, anim: 'pop',
        t0: cue.emphasisAt ?? start + (end-start)*0.4, y: y/K + (cue.gap ?? 158),
        size: fitted(emphasis, 'NeonSerif', cue.emphasisSize ?? 142, 0.84) }
      items.push({ ...accent, id: 'shd'+i, c1: '#08294c', c2: '#08294c', glow: '#061528', glowAmt: 102 },
        { ...accent, id: 'b'+i, c1: '#91fcff', c2: '#44efff', glow: '#00bcff', glowAmt: 107, sweep: cue.sweep ?? true })
    }
    const iconY = cue.iconY == null ? y - 208*K : cue.iconY*cv.height
    const iconAt = cue.iconAt ?? items.at(-1).t0
    if (icon && (!Object.hasOwn(images, icon) || iconAt < start || iconAt >= end ||
        iconY < 78*K || iconY > y - (bold.size/2 + 88)*K))
      throw Error('Kiểm tra icon, vị trí và mốc giây ở câu ' + (i+1))
    return { start, end, items, icon, iconY, iconAt }
  })

  window.paint = t => {
    ctx.clearRect(0, 0, cv.width, cv.height)
    for (const { start, end, items, icon, iconY, iconAt } of layers) {
      if (t < start || t > end) continue
      for (const it of items) {
        if (t < it.t0) continue
        ctx.save()
        if (it.font === 'NeonSerif') {
          ctx.translate(cv.width/2, 0)
          ctx.scale(0.84, 1)
          ctx.translate(-cv.width/2, 0)
        }
        drawText(it, t)
        ctx.restore()
      }
      if (!icon || t < iconAt) continue
      const enter = Math.min(1, (t-iconAt)/0.12)
      const size = 156*K * (1 - 0.06*(1-enter)**3)
      const u = K/0.75
      ctx.save()
      ctx.globalAlpha = Math.min(enter, (end-t)/0.15)
      ctx.filter = 'drop-shadow(0 '+3*u+'px '+6*u+'px #061128a6) drop-shadow(0 0 '+9*u+'px #00d5fa70)'
      ctx.drawImage(images[icon], (cv.width-size)/2, iconY-size/2, size, size)
      ctx.restore()
    }
    return cv.toDataURL().split(',')[1]
  }
}

async function paintFrames(dir, { width, height }, count, cues) {
  const { effects, fonts, svg } = resources()
  const browser = await chromium.launch({ channel: 'chrome', headless: true })
  try {
    const context = await browser.newContext({ offline: true })
    const page = await context.newPage()
    await page.addScriptTag({ content:
      'const cv=document.createElement("canvas"),ctx=cv.getContext("2d"),exporting=true,K=' +
      Math.min(width,height)/1440 + ';cv.width=' + width + ';cv.height=' + height + ';\n' + effects })
    await page.evaluate(prepare, { fonts, svg, cues })
    for (let i = 0; i < count; i++) {
      const data = await page.evaluate(t => window.paint(t), i/fps)
      fs.writeFileSync(path.join(dir, i + '.png'), Buffer.from(data, 'base64'))
      if (i % 150 === 0) console.log('Neon', i, '/', count)
    }
  } finally { await browser.close() }
}

function streams(file) {
  return JSON.parse(execFileSync('ffprobe', ['-v','error','-show_streams','-of','json',file])).streams
}

async function render() {
  const [base, plan, output, audio = base] = process.argv.slice(2)
  if (base === '--check') {
    const { svg } = resources()
    if (Object.keys(svg).length !== 8) throw Error('Chưa đủ 8 icon Neon.')
    const browser = await chromium.launch({ channel: 'chrome', headless: true })
    await browser.close()
    console.log('Talking Head Neon sẵn sàng.')
    return
  }
  if (!output) throw Error('node scripts/render.cjs BASE.mp4 PLAN.json OUTPUT.mp4 [AUDIO.mp4]')
  if (fs.existsSync(output)) throw Error('Tệp đã có. Hãy chọn tên mới.')
  const video = streams(base).find(s => s.codec_type === 'video')
  const sound = streams(audio).find(s => s.codec_type === 'audio')
  const count = Math.round(Number(video.duration) * fps)
  const { subtitles, cues } = JSON.parse(fs.readFileSync(plan, 'utf8'))
  if (!sound || !Number.isFinite(count) || count < 1) throw Error('Cần hình có thời lượng xác định và tiếng người nói.')
  if (subtitles !== false && (!cues?.length || cues.some(c => !c.title?.trim() ||
      !Number.isFinite(c.start) || !Number.isFinite(c.end) || c.start < 0 || c.end <= c.start ||
      c.end > count/fps + 0.1 || (c.emphasisAt != null && !(c.start <= c.emphasisAt && c.emphasisAt < c.end)))))
    throw Error('Kiểm tra nội dung và mốc thời gian phụ đề sau cắt.')
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cutflow-neon-'))
  try {
    const args = ['-v','error','-nostdin','-n','-i',base,'-i',audio]
    if (subtitles === false) {
      args.push('-map','0:v:0','-c:v','copy')
    } else {
      await paintFrames(dir, video, count, cues)
      args.push('-framerate',String(fps),'-i',path.join(dir,'%d.png'),'-filter_complex',
        '[0:v]fps=30,settb=1/30,setpts=N[base];[2:v]settb=1/30,setpts=N[fg];[base][fg]overlay=shortest=1:format=yuv420,setsar=1[v]',
        '-map','[v]','-r','30','-fps_mode','cfr','-c:v','libx264','-crf','16','-preset','fast','-threads','7','-pix_fmt','yuv420p')
      if (video.color_space === 'bt709') args.push('-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709')
    }
    console.log('Đang ghép hình và tiếng…')
    execFileSync('ffmpeg', [...args,'-map','1:a:0','-c:a',sound.codec_name === 'aac' ? 'copy' : 'aac',
      '-t',video.duration,'-movflags','+faststart',output], { stdio: 'inherit' })
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}

render().catch(e => { console.error(e.message); process.exitCode = 1 })
