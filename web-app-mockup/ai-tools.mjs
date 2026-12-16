import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { homedir } from 'node:os'

const run = promisify(execFile)
const win = process.platform === 'win32'
const PATH = [process.env.PATH, homedir() + '/.local/bin', '/opt/homebrew/bin', '/usr/local/bin', '/Applications/Gemini.app/Contents/Helpers'].join(win ? ';' : ':')
const options = { env: { ...process.env, PATH }, timeout: 15000, shell: win }

const tools = [
  { id: 'claude', name: 'Claude Code', bin: 'claude', status: ['auth', 'status'],
    loggedIn: out => { try { return JSON.parse(out).loggedIn === true } catch { return null } },
    login: 'claude auth login', install: 'npm install -g @anthropic-ai/claude-code' },
  { id: 'codex', name: 'Codex CLI', bin: 'codex', status: ['login', 'status'],
    loggedIn: out => /logged in/i.test(out) && !/not logged in/i.test(out),
    login: 'codex login', install: 'brew install --cask codex' },
  { id: 'gemini', name: 'Gemini (agy)', bin: 'agy', status: null,
    login: '/Applications/Gemini.app/Contents/Helpers/agy acp --login', install: 'Cài ứng dụng Gemini cho Mac rồi mở lại CutFlow.' }
]

async function probe(tool) {
  const info = { id: tool.id, name: tool.name, login: tool.login, install: tool.install, installed: false, version: '', loggedIn: null }
  try { info.version = (await run(tool.bin, ['--version'], options)).stdout.trim().split('\n')[0].slice(0, 80) }
  catch { return info }
  info.installed = true
  if (tool.status) {
    try {
      const { stdout, stderr } = await run(tool.bin, tool.status, options)
      info.loggedIn = tool.loggedIn(stdout + stderr)
    } catch (e) { info.loggedIn = tool.loggedIn(String(e.stdout || '') + String(e.stderr || '')) || false }
  }
  return info
}

export const aiTools = () => Promise.all(tools.map(probe))

// The command comes from the fixed table above, never from the browser.
export async function openLogin(id) {
  const tool = tools.find(t => t.id === id)
  if (!tool) throw Error('Không có công cụ AI này.')
  if (process.platform !== 'darwin') throw Error('Hãy mở Terminal và chạy: ' + tool.login)
  const command = 'export PATH=' + JSON.stringify(PATH) + '; ' + tool.login
  await run('/usr/bin/osascript', ['-e', 'tell application "Terminal" to activate', '-e', 'tell application "Terminal" to do script ' + JSON.stringify(command)])
  return true
}
