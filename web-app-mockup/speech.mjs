import { spawn } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const python = join(homedir(), '.tour-ad-video/asr/bin/python')
const script = fileURLToPath(new URL('./speech.py', import.meta.url))
const invalid = 'Hãy dùng tệp trên máy hoặc link video công khai trực tiếp từ TikTok hay YouTube.'

function videoUrl(input) {
  if (!URL.canParse(input)) throw new Error(invalid)
  const {protocol,hostname,port,username,password,pathname,searchParams} = new URL(input)
  if (!['http:','https:'].includes(protocol) || port || username || password) throw new Error(invalid)
  const path = pathname.replace(/\/$/,'')
  if (/(^|\.)tiktok\.com$/.test(hostname)) {
    const video = path.match(/^\/(?:(@[^/]+|share)\/)?video\/(\d+)$/)
    if (video) {
      const user = /^@[\w.-]+$/.test(video[1]) ? video[1] : 'share'
      return 'https://www.tiktok.com/'+user+'/video/'+video[2]
    }
    if (/^\/t\/[\w-]+$/.test(path)) return 'https://www.tiktok.com'+path+'/'
    if (/^(vm|vt)\.tiktok\.com$/.test(hostname) && /^\/[\w-]+$/.test(path))
      return 'https://'+hostname+path+'/'
  }
  let id
  if (/^(www\.)?youtu\.be$/.test(hostname)) id = path.slice(1)
  if (/(^|\.)youtube\.com$/.test(hostname)) {
    if (path === '/watch' && searchParams.getAll('v').length === 1) id = searchParams.get('v')
    else id = path.match(/^\/(?:shorts|live|embed)\/([\w-]{11})$/)?.[1]
  }
  if (!/^[\w-]{11}$/.test(id || '')) throw new Error(invalid)
  return 'https://www.youtube.com/watch?v='+id
}

function run(command, args, signal, failure) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    const child = spawn(command, args, {detached:true, stdio:['ignore','pipe','ignore']})
    let output = ''
    child.stdout.setEncoding('utf8').on('data', chunk => {output += chunk})
    // Stop the whole process group, including ffmpeg.
    const abort = () => {
      try { process.kill(-child.pid, 'SIGKILL') } catch {}
    }
    signal?.addEventListener('abort', abort, {once:true})
    child.once('error', () => reject(new Error(failure)))
    child.once('close', code => {
      signal?.removeEventListener('abort', abort)
      if (signal?.aborted) reject(signal.reason)
      else if (code !== 0) reject(new Error(failure))
      else resolve(output)
    })
  })
}

export async function transcribe(path, signal) {
  signal?.throwIfAborted()
  let folder
  try {
    if (!isAbsolute(path)) {
      const url = videoUrl(path)
      folder = await mkdtemp(join(tmpdir(), 'cutflow-asr-'))
      path = join(folder, 'audio')
      await run('yt-dlp', ['--ignore-config','--no-plugin-dirs','--no-cache-dir',
        '--no-playlist','--no-progress','--quiet','--socket-timeout','15','--retries','1','--fragment-retries','1',
        '--match-filter','!is_live','--fixup','never','-f','bestaudio/best[acodec!=none]','-o',path,'--',url],
        signal, 'Không lấy được âm thanh từ link. Hãy kiểm tra quyền xem công khai hoặc tải tệp lên.')
    }
    const failure = 'Không chép được lời thoại. Hãy kiểm tra bộ nhận dạng Whisper trên máy.'
    const output = await run(python, ['-I','-B',script,path], signal, failure)
    let result
    try { result = JSON.parse(output) } catch { throw new Error(failure) }
    if (result.error) throw new Error(result.error)
    return result
  } finally {
    if (folder) await rm(folder, {force:true, recursive:true})
  }
}
