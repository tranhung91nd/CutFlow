import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { extname } from 'node:path'
import { createInterface } from 'node:readline'

const login='Hãy đăng nhập Gemini bằng lệnh /Applications/Gemini.app/Contents/Helpers/agy acp --login trong Terminal, rồi thử lại.'
const failed='Không kết nối được với Gemini. Hãy kiểm tra Gemini trên máy và thử lại.'
const PATH=[process.env.PATH,homedir()+'/.local/bin','/Applications/Gemini.app/Contents/Helpers'].join(process.platform==='win32'?';':':')

export function createGemini(cwd,emit,resumeId){
  let child,sessionId=resumeId,turn,seq=0,pending
  const permissions=new Map()
  const write=msg=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n')

  function finish(error){
    if(!turn)return
    const {stopped,timer}=turn
    clearTimeout(timer)
    permissions.clear()
    turn=null
    emit({type:'done',...(stopped?{stopped:true}:error?{error}:{})})
  }

  function shutdown(error){
    const proc=child
    child=null
    if(proc){
      proc.stdin.end()
      proc.kill()
    }
    pending?.reject(Error(error||failed))
    pending=null
    finish(error)
  }

  // ACP setup and prompts are sequential. Permission requests arrive in the other direction.
  function request(method,params){
    return new Promise((resolve,reject)=>{
      const id=++seq
      pending={id,resolve,reject}
      write({id,method,params})
    })
  }

  function reply(id,value){
    const options=permissions.get(id)
    if(!options||typeof value!=='boolean')return false
    permissions.delete(id)
    const option=options.find(o=>o.kind===(value?'allow_once':'reject_once'))
    const outcome=option?{outcome:'selected',optionId:option.optionId}:{outcome:'cancelled'}
    write({id,result:{outcome}})
    return true
  }

  function receive({id,method,params,result,error}){
    if(!method){
      if(!pending||pending.id!==id)return
      const response=pending
      pending=null
      if(error)response.reject(Error(/authentication required|please sign in/i.test(error.message)?login:error.message||failed))
      else response.resolve(result)
      return
    }
    if(method==='session/request_permission'){
      if(!turn?.sent||turn.stopped||params.sessionId!==sessionId)
        return write({id,result:{outcome:{outcome:'cancelled'}}})
      const {toolCall:tool,options}=params
      const local=!tool._meta?.['gemini-cli']?.mcp&&options.some(o=>o.kind==='allow_once')
      const command=local&&tool.kind==='execute'
      const file=local&&(['read','edit','search','move','delete'].includes(tool.kind)||
        (tool.title?.startsWith('File ')&&typeof tool.rawInput?.Path==='string'))
      permissions.set(id,options)
      const detail=tool.rawInput?.CommandLine
        ? [tool.rawInput.CommandLine,tool.rawInput.Cwd||cwd].join('\n')
        : [tool.title,tool.rawInput&&JSON.stringify(tool.rawInput,null,2)].filter(Boolean).join('\n')
      emit({type:'approval',id,command,file,title:command?'Chạy lệnh':'Gemini cần bạn xác nhận',detail})
      return
    }
    if(id!=null)return write({id,error:{code:-32601,message:'Method not found'}})
    if(method!=='session/update'||!turn?.sent||turn.stopped||params.sessionId!==sessionId)return
    const u=params.update
    if(u.sessionUpdate==='agent_message_chunk'&&u.content?.type==='text')
      emit({type:'delta',text:u.content.text})
    if(u.sessionUpdate==='tool_call'){
      const detail=u.rawInput?.CommandLine||u.rawInput?.command
      emit({type:'activity',title:detail?'Chạy lệnh':u.title||'Gemini đang xử lý',detail})
    }
    if(u.sessionUpdate==='tool_call_update'&&u.status==='failed')
      emit({type:'activity',title:'Thao tác chưa thành công',detail:u.title})
  }

  async function launch(){
    const proc=child=spawn('agy',['acp','--stdio'],{cwd,env:{...process.env,PATH}})
    const onFailure=()=>{if(child===proc)shutdown(failed)}
    proc.on('error',onFailure)
    proc.on('close',onFailure)
    proc.stdin.on('error',onFailure)
    proc.stderr.resume()
    createInterface({input:proc.stdout}).on('line',line=>{
      if(child!==proc)return
      let msg
      try{msg=JSON.parse(line)}catch{return}
      receive(msg)
    })
    await request('initialize',{protocolVersion:1,clientCapabilities:{}})
    const session=await request(sessionId?'session/load':'session/new',{cwd,mcpServers:[],sessionId})
    if(!sessionId){
      sessionId=session.sessionId
      emit({type:'thread',id:sessionId})
    }
  }

  async function send({text,model,effort,images=[]}){
    if(turn)throw Error('Gemini đang trả lời.')
    const task=turn={timer:setTimeout(()=>shutdown('Gemini chưa mở được phiên. Hãy thử lại.'),45000)}
    try{
      const prompt=await Promise.all(images.map(async path=>({
        type:'image',mimeType:'image/'+extname(path).slice(1).replace(/^jpg$/,'jpeg'),data:await readFile(path,'base64')
      })))
      if(turn!==task)return
      prompt.push({type:'text',text})
      if(!child)await launch()
      if(turn!==task)return
      await request('session/set_model',{sessionId,modelId:model+'-'+effort})
      if(turn!==task)return
      clearTimeout(task.timer)
      task.sent=true
      request('session/prompt',{sessionId,prompt}).then(({stopReason})=>{
        if(turn!==task)return
        if(stopReason==='cancelled')task.stopped=true
        finish(stopReason==='end_turn'?null:'Gemini đã dừng trước khi hoàn tất. Hãy thử lại.')
      }).catch(e=>{if(turn===task)shutdown(e.message)})
    }catch(e){if(turn===task)shutdown(e.message)}
  }

  function stop(){
    if(!turn||turn.stopped)return
    turn.stopped=true
    if(!turn.sent)return shutdown()
    for(const id of permissions.keys())write({id,result:{outcome:{outcome:'cancelled'}}})
    permissions.clear()
    write({method:'session/cancel',params:{sessionId}})
    turn.timer=setTimeout(shutdown,3000)
  }
  return {send,reply,stop,close(){if(turn)turn.stopped=true;shutdown()}}
}
