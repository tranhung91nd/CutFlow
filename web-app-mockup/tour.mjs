import http from 'node:http'
import https from 'node:https'
import { lookup } from 'node:dns'
import { BlockList, isIPv4 } from 'node:net'
import { gunzip, inflate, brotliDecompress } from 'node:zlib'
import { promisify } from 'node:util'

const MB = 1024 * 1024
const blocked = new BlockList()
for (const cidr of [
  '0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16',
  '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16',
  '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/3'
]) {
  const [address, bits] = cidr.split('/')
  blocked.addSubnet(address, Number(bits))
}
blocked.addAddress('168.63.129.16')

class TourError extends Error {}
const invalid = 'Hãy dùng link HTTP hoặc HTTPS công khai, không kèm tài khoản hay cổng riêng.'
const login = 'Trang yêu cầu đăng nhập hoặc chặn truy cập. Hãy bật chia sẻ công khai hoặc dán nội dung tour.'
const tooLarge = 'Nội dung quá lớn. Hãy dùng trang dưới 3 MB hoặc PDF dưới 12 MB.'

// The address returned here is used by the socket itself, not resolved again after validation.
function publicLookup(host, options, done) {
  lookup(host, { family: 4, all: true }, (error, entries) => {
    if (error) return done(error)
    if (!entries.length || entries.some(e => !isIPv4(e.address) || blocked.check(e.address))) return done(new TourError(invalid))
    done(null, entries[0].address, 4)
  })
}

function request(url, signal) {
  const { hostname, protocol } = url
  if (!['http:', 'https:'].includes(protocol) || url.port || url.username || url.password ||
      !hostname.includes('.') || hostname.includes(':') || /(^|\.)(localhost|local|internal|lan|home\.arpa)\.?$/.test(hostname) ||
      (isIPv4(hostname) && blocked.check(hostname))) throw new TourError(invalid)
  if (['accounts.google.com', 'login.microsoftonline.com'].includes(hostname)) throw new TourError(login)
  const doc = hostname === 'docs.google.com' && url.pathname.match(/^\/document\/d\/([\w-]+)(?:\/(?:edit|view|preview))?\/?$/)
  if (doc) url = new URL('https://docs.google.com/document/d/' + doc[1] + '/export?format=txt')
  const client = url.protocol === 'https:' ? https : http
  return new Promise((resolve, reject) => {
    client.get(url, {
      signal, agent: false, family: 4, lookup: publicLookup, rejectUnauthorized: true,
      headers: { 'User-Agent': 'CutFlow/1.0', 'Accept-Encoding': 'gzip', Accept: 'text/html, text/plain, application/xhtml+xml, application/pdf' }
    }, resolve).on('error', reject)
  })
}

async function readTour(response) {
  const headers = response.headers
  if (Number(headers['content-length']) > 12 * MB) throw new TourError(tooLarge)
  const chunks = []
  let size = 0
  for await (const chunk of response) {
    size += chunk.length
    if (size > 12 * MB) throw new TourError(tooLarge)
    chunks.push(chunk)
  }
  let data = Buffer.concat(chunks, size)
  const encoding = headers['content-encoding']?.toLowerCase()
  if (encoding && encoding !== 'identity') {
    const decompress = new Map([['gzip', gunzip], ['deflate', inflate], ['br', brotliDecompress]]).get(encoding)
    if (!decompress) throw new TourError('Không đọc được định dạng nén. Hãy dán nội dung tour.')
    data = await promisify(decompress)(data, { maxOutputLength: 12 * MB })
  }
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') return { kind: 'pdf', content: data.toString('base64') }
  const type = headers['content-type'] || ''
  if (data.length > 3 * MB) throw new TourError(tooLarge)
  if (data.includes(0) || (type && !/^(text\/(html|plain|markdown)|application\/xhtml\+xml)\b/i.test(type))) {
    throw new TourError('Hãy dùng link trang tour, tệp văn bản hoặc PDF.')
  }
  const charset = type.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1] || 'utf-8'
  const content = new TextDecoder(charset).decode(data).trim()
  if (!content) throw new TourError('Trang trống. Hãy kiểm tra link hoặc dán nội dung tour.')
  if (Buffer.byteLength(content) > 3 * MB) throw new TourError(tooLarge)
  const html = /html/i.test(type) || /^<(?:!doctype html|html\b)/i.test(content)
  if (html && /<title[^>]*>\s*(?:đăng nhập|sign in|log in|login|just a moment|access denied)/i.test(content)) throw new TourError(login)
  return { kind: html ? 'html' : 'text', content }
}

export async function fetchTour(url) {
  const signal = AbortSignal.timeout(15000)
  try {
    if (typeof url !== 'string' || url.length > 8192) throw new TourError(invalid)
    let next = new URL(url)
    for (let redirects = 0; redirects <= 5; redirects++) {
      const response = await request(next, signal)
      const { statusCode: code, headers } = response
      try {
        if ([301, 302, 303, 307, 308].includes(code) && headers.location) {
          next = new URL(headers.location, next)
          continue
        }
        if ([401, 403, 407].includes(code)) throw new TourError(login)
        if (code !== 200) throw new TourError('Không tải được tour (HTTP ' + code + '). Hãy kiểm tra link hoặc thử lại sau.')
        return await readTour(response)
      } finally {
        response.destroy()
      }
    }
    throw new TourError('Link chuyển hướng quá nhiều lần. Hãy dán link trực tiếp của tour.')
  } catch (error) {
    if (error instanceof TourError) throw error
    if (signal.aborted) throw new TourError('Trang phản hồi quá chậm. Hãy thử lại hoặc dán nội dung tour.')
    if (error.code === 'ERR_INVALID_URL') throw new TourError(invalid)
    if (error.code === 'ERR_BUFFER_TOO_LARGE') throw new TourError(tooLarge)
    throw new TourError('Không đọc được trang tour. Hãy kiểm tra kết nối, link hoặc dán nội dung tour.')
  }
}
