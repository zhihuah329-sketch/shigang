// Local test pages only. No host bridge, links or writes to the user's records.
function replayItem(sample,scenario){
 const frame=document.createElement('iframe')
 frame.setAttribute('sandbox','allow-same-origin')
 frame.style.cssText='position:fixed;left:-9000px;top:0;width:500px;height:450px'
 document.body.append(frame)
 try{
  const doc=frame.contentDocument
  const location=new URL('https://example.invalid/job_detail/'+sample.id+'.html')
  const job={...sample,link:location.href}
  const {action,chat}=((document,location)=>({action:ACTION_FIXTURE,chat:CHAT_FIXTURE}))(doc,location)
  const body=doc.body
  body.innerHTML='<h1></h1><div class="company-info"><a></a></div><div class="job-boss-info"><h2></h2></div><button>立即沟通</button>'
  const get=s=>doc.querySelector(s)
  get('h1').textContent=job.title
  get('a').textContent=job.company
  get('h2').textContent=scenario==='noName'?'':job.recruiter+' 刚刚活跃'
  if(scenario==='limit')body.append('安全验证')
  let clicks=0
  get('button').onclick=()=>{
   const panel=doc.createElement('div')
   panel.className='chat-dialog'
   panel.innerHTML='<h3></h3><ul><li></li></ul><textarea></textarea><button>发送</button>'
   body.append(panel)
   get('h3').textContent=(scenario==='noName'?'':scenario==='newName'?'其他人 ':job.recruiter+' ')+job.company+'·招聘经理'
   get('li').textContent='已发送Boss您好，我想进一步了解'+job.title+'这个岗位。'
   if(scenario==='duplicate')get('ul').append(Object.assign(doc.createElement('li'),{textContent:'已发送'+job.msg}))
   if(scenario==='default')get('textarea').remove()
   get('.chat-dialog button').onclick=()=>{
    clicks++
    if(scenario!=='unknown')get('ul').append(Object.assign(doc.createElement('li'),{textContent:'已发送'+get('textarea').value}))
   }
  }
  const fail=reason=>({reason,clicks,ok:false})
  if(action(job,false)!=='可沟通')return fail('核验失败或受限，未操作')
  if(action(job,true)!=='已点击')return fail('未打开模拟窗口')
  const run=phase=>chat(job,phase,'fixture-'+job.id)
  const prepared=run('prepare')
  if(!prepared.startsWith('已填写'))return fail('仅模拟招呼 · '+prepared)
  if(scenario==='changed')get('h3').textContent='其他公司·招聘经理'
  const submitted=run('submit')
  if(submitted!=='已提交自定义消息')return fail('未提交 · '+submitted)
  if(run('receipt')!=='已确认自定义消息'||clicks!==1)return fail('模拟结果未知，禁止重试')
  return {ok:true,clicks,reason:'模拟窗口已显示自定义消息'}
 }finally{frame.remove()}
}
function replayPanel(){
 const samples=Array.from({length:10},(_,i)=>({id:i+1,company:'虚构公司 '+(i+1),title:'硬件实习生',recruiter:'测试员'+(i+1),msg:'您好，想了解第'+(i+1)+'组硬件实习的工作内容。'}))
 modal('自动投递测试 · 仅本地',`<p>以下为十家虚构公司。仅操作本地模拟窗口，不连接 BOSS，不写入沟通记录。</p>
 <label>第 2 家模拟情景　<select id=scenario><option value=ok>正常</option><option value=default>只有默认招呼</option><option value=noName>无招聘人姓名</option><option value=newName>招聘人变化</option><option value=changed>会话公司变化</option><option value=duplicate>已有相同话术</option><option value=limit>出现验证</option><option value=unknown>未出现发送记录</option></select></label>
 <p id=progressLocal role=status>核对下方样本后启动。</p>
 <button class=on id=runLocal>确认并运行本地测试</button> <button id=haltLocal disabled>停止</button>
 ${samples.map(j=>`<article><b>${j.company} · ${j.title} · ${j.recruiter}</b><p>${j.msg}</p><small>未执行</small></article>`).join('')}`)
 const run=$('#runLocal'),stop=$('#haltLocal'),select=$('#scenario'),info=$('#progressLocal'),rows=dlg.querySelectorAll('article small')
 let stopped=false
 stop.onclick=()=>{stopped=true}
 dlg.onclose=()=>{if(!dlg.open){stopped=true;dlg.onclose=null}}
 run.onclick=async()=>{
  if(run.disabled)return
  run.disabled=select.disabled=true;stop.disabled=false
  let done=0,ok=0,reason=''
  for(const job of samples){
   await new Promise(r=>setTimeout(r,250))
   if(stopped||!dlg.open||!run.isConnected){reason='已停止';break}
   let r
   try{r=replayItem(job,job.id===2?select.value:'ok')}catch(e){r={reason:'本地页面异常，已暂停'}}
   rows[done++].textContent=r.reason
   if(!r.ok){reason='第 '+done+' 家暂停 · '+r.reason;break}
   info.textContent='测试中 · '+(++ok)+' / 10'
  }
  stop.disabled=true
  info.textContent=(reason||'本地测试完成')+' · 模拟自定义消息 '+ok+' 条 · 未执行 '+(samples.length-done)+' 家'
 }
}
