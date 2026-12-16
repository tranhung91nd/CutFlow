import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { homedir } from 'node:os'
import { createInterface } from 'node:readline'

export function createCodex(cwd, emit, resumeId) {
  let proc, thread = resumeId, turn, closed = false, sequence = 0
  const pending = new Map(), prompts = new Map()
  const activity = (title, detail) => emit({type:'activity', title, detail})
  const write = msg => proc.stdin.write(JSON.stringify(msg) + '\n')

  function request(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++sequence
      const timer = setTimeout(() => disconnect(proc, 'AI không phản hồi. Hãy thử lại.'), 60000)
      pending.set(id, {resolve, reject, timer})
      write({id, method, params})
    })
  }

  function dismiss(requestId) {
    for (const [id, prompt] of prompts) {
      if (requestId !== undefined && prompt.id !== requestId) continue
      prompts.delete(id)
      emit({type:'dismiss', id})
    }
  }

  function finish(current, error, interrupted = false) {
    if (!current || current !== turn) return
    clearTimeout(current.timeout)
    turn = null
    dismiss()
    if (current.stopping || interrupted) emit({type:'done', stopped:true})
    else emit(error ? {type:'done', error} : {type:'done'})
  }

  function disconnect(child, error) {
    if (!child || child !== proc) return
    proc = null
    for (const job of pending.values()) {
      clearTimeout(job.timer)
      job.reject(Error(error))
    }
    pending.clear()
    child.stdin.end()
    setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) child.kill()
    }, 1500).unref()
    finish(turn, error)
  }

  function promptUser(method, id, p) {
    const key = randomUUID()
    const reject = () => write({id, error:{code:-32601, message:'Unsupported request'}})
    if (!turn?.submitted || turn.stopping || (p.threadId && p.threadId !== thread) ||
        (turn.id && p.turnId && p.turnId !== turn.id)) return reject()
    if (method === 'item/tool/requestUserInput') {
      if (p.questions.some(q => q.isSecret)) return reject()
      const questions = p.questions.map(({id, header, question, options}) => ({id, header, question, options:options || []}))
      prompts.set(key, {id, questions})
      return emit({type:'question', id:key, title:'Cần bạn bổ sung thông tin', questions})
    }
    let title, detail, decide
    if (method === 'item/commandExecution/requestApproval' || method === 'item/fileChange/requestApproval') {
      const choices = p.availableDecisions
      const deny = choices && !choices.includes('decline') ? 'cancel' : 'decline'
      if (choices && !choices.includes('accept')) return write({id, result:{decision:deny}})
      title = method.includes('fileChange') ? 'Cho phép sửa tệp?' : 'Cho phép thực hiện lệnh này?'
      detail = [p.command, turn.files.get(p.itemId), p.cwd, p.grantRoot, p.networkApprovalContext?.host,
        p.additionalPermissions && JSON.stringify(p.additionalPermissions), p.reason]
      decide = ok => ({decision:ok ? 'accept' : deny})
    } else if (method === 'item/permissions/requestApproval') {
      title = 'Cấp quyền cho lượt này?'
      detail = [p.reason, p.cwd, JSON.stringify(p.permissions)]
      decide = ok => ({permissions:ok ? Object.fromEntries(Object.entries(p.permissions).filter(([,v]) => v != null)) : {}, scope:'turn'})
    } else if (method === 'mcpServer/elicitation/request') {
      if (p.mode !== 'form' || Object.keys(p.requestedSchema?.properties || {}).length) {
        activity('Công cụ yêu cầu xác minh riêng', p.serverName)
        return write({id, result:{action:'decline', content:null, _meta:null}})
      }
      title = 'Xác nhận thao tác của công cụ?'
      detail = [p.serverName, p.message]
      decide = ok => ({action:ok ? 'accept' : 'decline', content:ok ? {} : null, _meta:null})
    } else return reject()
    prompts.set(key, {id, decide})
    emit({type:'approval', id:key, command:method==='item/commandExecution/requestApproval', title, detail:detail.filter(Boolean).join('\n')})
  }

  function reply(id, value) {
    const prompt = prompts.get(id)
    if (!prompt || !proc || turn?.stopping) return false
    let result
    if (prompt.questions && value === false) {
      result = {answers:{}}
    } else if (prompt.questions) {
      if (!prompt.questions.every(q => typeof value?.[q.id] === 'string')) return false
      result = {answers:Object.fromEntries(prompt.questions.map(q => [q.id, {answers:[value[q.id]]}]))}
    } else {
      if (typeof value !== 'boolean') return false
      result = prompt.decide(value)
    }
    prompts.delete(id)
    write({id:prompt.id, result})
    return true
  }

  function message(id, text) {
    if (!text) return
    const separator = turn.messages.size && !turn.messages.has(id) ? '\n\n' : ''
    turn.messages.add(id)
    emit({type:'delta', text:separator + text})
  }

  function notify(method, p) {
    if (!turn?.submitted || p.threadId !== thread) return
    const id = p.turnId || p.turn?.id
    if (turn.id && id && turn.id !== id) return
    if (method === 'turn/started') turn.id = id
    else if (method === 'turn/completed') {
      const {status, error} = p.turn
      finish(turn, error?.message || (status === 'failed' ? 'Không thể hoàn tất yêu cầu.' : null), status === 'interrupted')
    } else if (method === 'serverRequest/resolved') dismiss(p.requestId)
    else if (method === 'error' && !p.willRetry) finish(turn, p.error?.message || 'Lỗi kết nối với AI.')
    else if (turn.stopping) return
    else if (method === 'item/agentMessage/delta') message(p.itemId, p.delta)
    else if (method === 'turn/plan/updated') {
      activity('Kế hoạch', p.plan.map(s => (s.status === 'completed' ? '✓ ' : s.status === 'inProgress' ? '→ ' : '· ') + s.step).join('\n'))
    } else if (method === 'item/started' || method === 'item/completed') {
      const i = p.item
      if (method === 'item/completed') {
        if (i.type === 'agentMessage' && !turn.messages.has(i.id)) message(i.id, i.text)
        if (i.type === 'plan') activity('Kế hoạch', i.text)
        if (i.type === 'commandExecution' && i.status === 'failed') activity('Lệnh chưa thành công', i.command)
      } else if (i.type === 'commandExecution') activity('Chạy lệnh', i.command)
      else if (i.type === 'fileChange') {
        const paths = (i.changes || []).map(change => change.path).join('\n')
        turn.files.set(i.id, paths)
        activity('Chỉnh sửa tệp', paths)
      } else if (i.type === 'webSearch') activity('Tìm kiếm trên web', i.query)
      else if (i.type === 'imageView') activity('Xem ảnh', i.path)
      else if (i.type === 'imageGeneration') activity('Tạo ảnh')
      else if (i.type === 'mcpToolCall' || i.type === 'dynamicToolCall') activity('Dùng công cụ', i.tool)
      else if (i.type === 'collabAgentToolCall') activity('Phối hợp với trợ lý', i.tool)
    }
  }

  function receive(line) {
    let msg
    try { msg = JSON.parse(line) } catch { return }
    const {id, method, params = {}} = msg
    if (method) {
      if (id != null) promptUser(method, id, params)
      else notify(method, params)
      return
    }
    const job = pending.get(id)
    if (!job) return
    pending.delete(id)
    clearTimeout(job.timer)
    if (msg.error) job.reject(Error(msg.error.message || 'AI từ chối yêu cầu.'))
    else job.resolve(msg.result)
  }

  async function connect(model) {
    const PATH = [process.env.PATH, homedir()+'/.local/bin', '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean).join(process.platform==='win32'?';':':')
    const child = proc = spawn('codex', ['--no-daemon','app-server','--stdio','--enable','default_mode_request_user_input'],
      {cwd, env:{...process.env, PATH}, stdio:['pipe','pipe','ignore']})
    const lost = () => disconnect(child, 'Mất kết nối với AI trên máy. Hãy thử lại.')
    child.once('error', lost)
    child.once('close', lost)
    child.stdin.on('error', lost)
    createInterface({input:child.stdout}).on('line', line => { if (child === proc) receive(line) })
    await request('initialize', {clientInfo:{name:'cutflow', title:'CutFlow', version:'1.0.0'},
      capabilities:{experimentalApi:true, requiredHumanApproval:true, requestAttestation:false}})
    write({method:'initialized', params:{}})
    const params = {cwd, model, sandbox:'workspace-write', approvalPolicy:'on-request', approvalsReviewer:'user'}
    const result = thread ? await request('thread/resume', {...params, threadId:thread, excludeTurns:true})
      : await request('thread/start', params)
    if (result.approvalsReviewer && result.approvalsReviewer !== 'user')
      throw Error('Phiên này không hỗ trợ phê duyệt trực tiếp. Hãy kiểm tra thiết lập quyền.')
    thread = result.thread.id
    emit({type:'thread', id:thread})
  }

  async function send({text, model, effort, images = []}) {
    if (closed || turn) throw Error('Phiên đã đóng hoặc đang xử lý yêu cầu khác.')
    const current = turn = {messages:new Set(), files:new Map()}
    try {
      if (!proc) await connect(model)
      if (turn !== current) return
      if (current.stopping) return finish(current)
      const input = images.map(path => ({type:'localImage', path}))
      if (text) input.push({type:'text', text, text_elements:[]})
      current.submitted = true
      const result = await request('turn/start', {threadId:thread, model, effort, input})
      if (turn !== current) return
      current.id = result.turn.id
      if (current.stopping) interrupt(current)
    } catch (error) {
      if (current !== turn) return
      if (!current.submitted) disconnect(proc, error.message)
      finish(current, error.message)
    }
  }

  function interrupt(current) {
    if (!current.id || current.interrupting) return
    current.interrupting = true
    request('turn/interrupt', {threadId:thread, turnId:current.id}).catch(() => {
      if (turn === current) disconnect(proc)
    })
  }

  function stop() {
    if (!turn || turn.stopping) return
    turn.stopping = true
    dismiss()
    turn.timeout = setTimeout(() => disconnect(proc), 5000)
    interrupt(turn)
  }

  function close() {
    closed = true
    stop()
    disconnect(proc)
  }

  async function steer(text) {
    if (!turn?.id || turn.stopping) throw Error('AI chưa sẵn sàng nhận bổ sung. Hãy thử gửi lại.')
    await request('turn/steer', {threadId:thread, expectedTurnId:turn.id, input:[{type:'text',text,text_elements:[]}]})
  }

  return {send, stop, reply, close, steer}
}
