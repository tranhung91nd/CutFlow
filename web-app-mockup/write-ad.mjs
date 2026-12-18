import fs from 'node:fs'
import {join,delimiter} from 'node:path'
import {tmpdir,homedir} from 'node:os'
import {spawn} from 'node:child_process'

// Node port of writeAd in native/main.swift, for CutFlow outside the macOS app.
function choose({provider,model,effort}){
  if(provider==='gemini'){
    if(!['gemini-4-neon','gemini-4-carbon'].includes(model)||!(['low','medium','high'].includes(effort)||(model==='gemini-4-neon'&&effort==='xhigh')))
      throw Error('Hãy kiểm tra mô hình và mức suy luận Gemini.')
    return {bin:'agy',flags:['--model',model+'-'+effort]}
  }
  if(!['codex','claude'].includes(provider))throw Error('Hãy chọn công cụ AI hợp lệ.')
  if(model==null&&effort==null)return {bin:provider,flags:[]}
  const models=provider==='claude'?['claude-opus-5-5','claude-sonnet-5-5']:['gpt-6.2-sol']
  if(!models.includes(model))throw Error('Mô hình không phù hợp với công cụ đã chọn.')
  if(!(['low','medium','high','xhigh','max'].includes(effort)||(provider==='codex'&&effort==='ultra')))
    throw Error('Mức suy luận không phù hợp với mô hình đã chọn.')
  return {bin:provider,flags:['--model',model,...(provider==='claude'?['--effort',effort]:['-c',`model_reasoning_effort="${effort}"`])]}
}

export async function writeAd(data){
  const prompt=String(data.prompt||'')
  if(!prompt.trim())throw Error('Hãy nhập thông tin quảng cáo.')
  if([...prompt].length>30000)throw Error('Hãy rút gọn yêu cầu xuống tối đa 30.000 ký tự.')
  const {bin,flags}=choose(data)
  let args,input=prompt
  if(bin==='agy'){
    args=[...flags,'--input-format','stream-json','--output-format','stream-json','--disable-slash-commands','--settings','{"permissions":{"deny":["*"]}}']
    input=JSON.stringify({event:'user',message:{content:prompt}})+'\n'
  }else if(bin==='claude'){
    args=[...flags,'-p','--safe-mode','--tools','','--disable-slash-commands','--strict-mcp-config','--no-session-persistence','--output-format','text','--system-prompt',
      'Chỉ trả về lời quảng cáo tiếng Việt để đọc thành tiếng, không tiêu đề hoặc chỉ dẫn dựng. Không tự thêm dữ kiện, giá hoặc ưu đãi.']
  }else{
    args=['--no-daemon','exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only',
      '--disable','shell_tool','--disable','unified_exec','--disable','apps','--disable','plugins','--disable','multi_agent',
      '--disable','shell_snapshot','-c','web_search="disabled"',...(flags.length?flags:['-c','model_reasoning_effort="low"']),'--color','never','-']
  }
  const paths=[join(homedir(),'.local/bin'),'/opt/homebrew/bin','/usr/local/bin','/usr/bin','/bin',...(process.env.PATH||'').split(delimiter)]
  const path=paths.map(p=>join(p,bin)).find(f=>{try{fs.accessSync(f,fs.constants.X_OK);return true}catch{return false}})
  if(!path)throw Error('Chưa tìm thấy công cụ AI đã chọn trên máy.')
  const cwd=fs.mkdtempSync(join(tmpdir(),'cutflow-ad-'))
  try{
    const {code,out}=await new Promise((done,fail)=>{
      const child=spawn(path,args,{cwd,env:{...process.env,PATH:paths.join(delimiter),PWD:cwd},stdio:['pipe','pipe','ignore']})
      const chunks=[]
      const timer=setTimeout(()=>{child.kill();setTimeout(()=>child.kill('SIGKILL'),2000);fail(Error('AI chưa phản hồi sau 2 phút. Hãy thử lại.'))},120000)
      child.on('error',()=>{clearTimeout(timer);fail(Error('Không thể khởi động công cụ AI đã chọn.'))})
      child.stdout.on('data',c=>chunks.push(c))
      child.on('close',code=>{clearTimeout(timer);done({code,out:Buffer.concat(chunks).toString('utf8').trim()})})
      child.stdin.on('error',()=>{})
      child.stdin.end(input)
    })
    let text=out
    if(bin==='agy'){
      let result
      try{result=JSON.parse(out.split('\n').pop()).result}catch{}
      if(result?.status!=='SUCCESS'||typeof result.response!=='string')throw Error('Gemini chưa viết được lời thoại. Kiểm tra đăng nhập và kết nối mạng.')
      text=result.response.trim()
    }
    if(code!==0||!text)throw Error('AI chưa viết được lời thoại. Hãy kiểm tra đăng nhập và kết nối mạng.')
    return text
  }finally{fs.rmSync(cwd,{recursive:true,force:true})}
}
