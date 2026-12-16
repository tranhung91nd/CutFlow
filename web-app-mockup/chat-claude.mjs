import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { createInterface } from 'node:readline'

const labels = {
  Bash: 'Chạy lệnh', Read: 'Đọc tệp', Write: 'Ghi tệp', Edit: 'Chỉnh sửa tệp',
  Glob: 'Tìm tệp', Grep: 'Tìm nội dung', WebSearch: 'Tìm trên web', WebFetch: 'Đọc trang web',
  EnterPlanMode: 'Lập kế hoạch', ExitPlanMode: 'Duyệt kế hoạch', TodoWrite: 'Cập nhật kế hoạch',
  Agent: 'Giao việc', Skill: 'Dùng skill'
}

async function imageBlock(path) {
  const ext = extname(path).slice(1).toLowerCase()
  const type = ext === 'jpg' ? 'jpeg' : ext
  if (!['png', 'jpeg', 'gif', 'webp'].includes(type)) throw Error('Claude hỗ trợ ảnh PNG, JPEG, GIF và WebP.')
  return { type: 'image', source: { type: 'base64', media_type: 'image/' + type, data: await readFile(path, 'base64') } }
}

export function createClaude(cwd, emit, resumeId) {
  let child, session = resumeId, turn, model, effort
  const pending = new Map()
  const write = message => child.stdin.write(JSON.stringify(message) + '\n')
  const respond = (request_id, response) => write({ type: 'control_response', response: { request_id, ...response } })

  function finish(error) {
    if (!turn) return
    const { stopped, timer } = turn
    clearTimeout(timer)
    turn = null
    pending.clear()
    emit({ type: 'done', ...(stopped ? { stopped: true } : error ? { error } : {}) })
  }

  function shutdown(error) {
    const proc = child
    child = null
    if (proc && proc.exitCode === null) {
      proc.stdin.end()
      proc.kill()
    }
    finish(error)
  }

  function control(request) {
    turn.control = randomUUID()
    turn.timer = setTimeout(() => shutdown('Claude chưa phản hồi. Hãy thử lại.'), 45000)
    write({ type: 'control_request', request_id: turn.control, request })
  }

  function submit() {
    if (turn.model !== model) {
      model = turn.model
      return control({ subtype: 'set_model', model })
    }
    if (turn.effort !== effort) {
      effort = turn.effort
      return control({ subtype: 'apply_flag_settings', settings: { effortLevel: effort } })
    }
    turn.sent = true
    write({ type: 'user', parent_tool_use_id: null, session_id: session || '', message: { role: 'user', content: turn.content } })
  }

  function ask(id, request) {
    if (request.subtype !== 'can_use_tool') {
      return respond(id, { subtype: 'error', error: 'CutFlow không hỗ trợ yêu cầu này.' })
    }
    const { tool_name: name, input = {} } = request
    const title = labels[name] || name
    if (name === 'AskUserQuestion' && input.questions?.length) {
      const questions = input.questions.map(({ header, question, options = [] }, i) => ({
        id: String(i), header, question, options: options.map(({ label, description }) => ({ label, description }))
      }))
      pending.set(id, { input, questions })
      emit({ type: 'question', id, title: 'Claude cần bạn chọn', questions })
    } else {
      pending.set(id, { input })
      const file = ['Read', 'Write', 'Edit', 'MultiEdit', 'NotebookEdit', 'Glob', 'Grep', 'LS'].includes(name)
      emit({ type: 'approval', id, command: name === 'Bash', file, title, detail: JSON.stringify(input, null, 2) })
    }
  }

  function reply(id, value) {
    if (!pending.has(id) || turn?.stopped) return false
    const { input, questions } = pending.get(id)
    let decision = { behavior: 'deny', message: 'Người dùng từ chối yêu cầu này.' }
    if (questions && value !== false) {
      if (!value || typeof value !== 'object' || Array.isArray(value) ||
          !questions.every(q => typeof value[q.id] === 'string' && value[q.id].trim())) return false
      const answers = Object.fromEntries(questions.map(q => [q.question, value[q.id]]))
      decision = { behavior: 'allow', updatedInput: { ...input, answers } }
    } else if (!questions && value === true) {
      decision = { behavior: 'allow', updatedInput: input }
    }
    pending.delete(id)
    respond(id, { subtype: 'success', response: decision })
    return true
  }

  function delta(text) {
    if (!text) return
    turn.wrote = true
    emit({ type: 'delta', text })
  }

  function receive(m) {
    if (!turn) return
    if (!session && m.session_id && !m.parent_tool_use_id && (m.type !== 'system' || m.subtype === 'init')) {
      session = m.session_id
      emit({ type: 'thread', id: session })
    }
    if (m.type === 'result') {
      if (m.is_error || m.subtype?.startsWith('error')) return finish(m.errors?.join('\n') || m.result || 'Claude không hoàn tất yêu cầu.')
      if (!turn.stopped && !turn.wrote) delta(m.result)
      return finish()
    }
    if (turn.stopped) return
    if (m.type === 'control_response' && m.response?.request_id === turn.control) {
      clearTimeout(turn.timer)
      turn.control = null
      if (m.response.subtype === 'error') return shutdown(m.response.error || 'Claude từ chối cấu hình.')
      return submit()
    }
    if (m.type === 'control_request') return ask(m.request_id, m.request)
    if (m.type === 'control_cancel_request' && pending.delete(m.request_id)) {
      return emit({ type: 'dismiss', id: m.request_id })
    }
    if (m.type === 'stream_event' && !m.parent_tool_use_id) {
      const event = m.event
      if (event.type === 'message_start') turn.partial = false
      if (event.delta?.type === 'text_delta') {
        turn.partial = true
        delta(event.delta.text)
      }
    }
    if (m.type === 'assistant') {
      for (const block of m.message.content) {
        if (block.type === 'text' && !m.parent_tool_use_id && !turn.partial) delta(block.text)
        if (block.type !== 'tool_use' || block.name === 'AskUserQuestion') continue
        const input = block.input || {}
        const detail = input.command || input.file_path || input.query || input.pattern || input.url || input.description || input.skill
        emit({ type: 'activity', title: labels[block.name] || block.name, detail })
      }
    }
  }

  function launch() {
    model = turn.model
    effort = turn.effort
    const args = ['-p', '--verbose', '--input-format', 'stream-json', '--output-format', 'stream-json',
      '--include-partial-messages', '--permission-mode', 'manual', '--permission-prompts', 'host',
      '--permission-prompt-tool', 'stdio', '--tools', '', '--strict-mcp-config', '--model', model, '--effort', effort]
    if (session) args.push('--resume', session)
    const proc = child = spawn('claude', args, { cwd })
    proc.stderr.resume()
    const failed = () => {
      if (child === proc) shutdown('Không kết nối được Claude. Hãy kiểm tra cài đặt và đăng nhập.')
    }
    proc.on('error', failed)
    proc.on('close', failed)
    proc.stdin.on('error', failed)
    createInterface({ input: proc.stdout }).on('line', line => {
      if (child !== proc) return
      let message
      try { message = JSON.parse(line) } catch { return }
      receive(message)
    })
    control({ subtype: 'initialize', hooks: {} })
  }

  async function send({ text, model = 'sonnet', effort = 'medium', images = [] }) {
    if (turn) throw Error('Claude đang trả lời.')
    const request = turn = { model, effort }
    try {
      const content = await Promise.all(images.map(imageBlock))
      if (turn !== request) return
      if (text) content.push({ type: 'text', text })
      turn.content = content
      if (child) submit()
      else launch()
    } catch (error) {
      if (turn === request) finish(error.message)
    }
  }

  function stop() {
    if (!turn || turn.stopped) return
    turn.stopped = true
    if (!turn.sent) return shutdown()
    write({ type: 'control_request', request_id: randomUUID(), request: { subtype: 'interrupt' } })
    turn.timer = setTimeout(shutdown, 3000)
  }

  return { send, stop, reply, close() { if (turn) turn.stopped = true; shutdown() } }
}
