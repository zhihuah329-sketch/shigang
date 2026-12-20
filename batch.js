let batchWorking=false
let reservedJob=null
function batchValidate(targets,stage){
 return (stage==='inspect'||stage==='validate')&&targets.length>0&&withFirmLocks(()=>targets.every(t=>batchLocal(t,stage)))
}
function approvedJob(t){
 return db.jobs.find(j=>j.link===t.link&&j.title===t.title&&j.company===t.company)
}
function batchLocal(t,stage){
 const j=approvedJob(t)
 if(!j||jobSource(j)!=='boss')return false
 if(stage==='已确认自定义消息'||(j.state==='结果未知'&&['已跳过','已有沟通','岗位已关闭','撤销占位'].includes(stage))){
  if(reservedJob!==j||j.state!=='结果未知'||j.msg!==t.msg)return false
  result(j.link,stage==='撤销占位'?'待沟通':stage)
  reservedJob=null
  return true
 }
 if(j.state!=='待沟通'||blocked(j,true)||!degreeMatch(j)||countedSubmission(j)||j.resumeNote==='简历发送待核实')return false
 if(stage==='已有沟通'||stage==='岗位已关闭'){result(j.link,stage);return true}
 if(stage==='inspect')return true
 if(!t.msg||t.msg!==draftFor(j).trim()||t.msg.length>500)return false
 if(stage==='validate')return true
 if(stage!=='reserve'||reservedJob)return false
 // Persist a crash-safe lock before either external action.
 j.msg=t.msg
 result(j.link,'结果未知')
 reservedJob=j
 return JSON.parse(localStorage.getItem('studio')).jobs.some(x=>x.link===j.link&&x.state==='结果未知'&&x.msg===t.msg)
}
function setBatchWorking(on){
 batchWorking=on
 if(!on)reservedJob=null
 const b=$('[data-act="stop"]')
 if(b)b.style.display=on?'flex':'none'
 for(const btn of document.querySelectorAll('nav button:not([data-act="stop"])'))btn.disabled=on
 if(on){if(dlg.open)dlg.close();showStatus('正在处理，请保持窗口可见')}
}
function sendBatchCommand(batchAction,jobs,token){
 if(batchWorking)return
 if(!who||!window.chrome?.webview)return alert('请先授权登录，再点左侧「确认账号」。')
 if(!jobs.length)return alert('请先加入符合当前学历及筛选要求的岗位。')
 const request={batchAction,account:who,jobs,token}
 setBatchWorking(true)
 try{chrome.webview.postMessage(request)}
 catch{setBatchWorking(false);alert('桌面连接失败，请核对官网，勿重复发送。')}
}
function canStart(){
 if(batchWorking)return false
 if(who&&window.chrome?.webview)return true
 modal('先连接 BOSS 账号','<p>已登录就点「确认账号」，还没登录就先打开 BOSS。选中的岗位会保留。</p><button class=on onclick="dlg.close();host(\'confirm\')">确认账号</button> <button onclick="dlg.close();host(\'login\')">去登录</button>')
 return false
}
function quickApply(){
 if(!canStart())return
 if(!chosen.size)selectBatch()
 if(!chosen.size){
  const unsent=pendingJobs().filter(j=>j.state==='待沟通')
  if(unsent.length)return openReview(unsent)
  return emptyBatch()
 }
 const added=addQueue([...chosen])
 if(added.length)openReview(added)
}
function openReview(items=pendingJobs()){
 if(!canStart())return
 const list=items.filter(j=>j.state==='待沟通')
 const valid=withFirmLocks(()=>list.filter(j=>batchLocal(j,'inspect')))
 if(!valid.length)return modal('暂无可投岗位','<p>本次没有符合条件的未沟通岗位。已联系和待核对记录不会重发。</p><button class=on onclick="dlg.close();render(1)">去岗位库选岗</button>')
 sendBatchCommand('review',valid.map(({company,title,link})=>({company,title,link})))
}
function batchFinished(r){
 setBatchWorking(false)
 if(dlg.open)dlg.close()
 render(6)
 const pending=Math.max(0,r.total-r.skipped-r.completed-r.unknown)
 const details=r.notes.map(x=>'<p>'+esc(x)+'</p>').join('')
 if(r.sending||!r.token||r.error){
  const summary=r.sending?'共 '+r.total+' 家 · 页面显示自定义消息 '+r.completed+' · 跳过 '+r.skipped+' · 结果未知 '+r.unknown+' · 未执行 '+pending:'本次未联系任何人'+(r.skipped?' · 已跳过 '+r.skipped+' 家':'')
  showStatus(summary)
  db.batchSummary=[new Date().toLocaleString(),summary,...r.notes,r.error].filter(Boolean).join('\n')
  save()
  if(!r.sending)return modal('暂无可确认的岗位',`<b>${esc(summary)}</b><p role=status>${esc(r.error)}</p>${details}<button class=on onclick="dlg.close();render(1)">换一批岗位</button> <button onclick="dlg.close()">返回清单</button>`)
  const todo=new Map(pendingJobs().filter(j=>j.state==='待沟通').map(j=>[j.link,j]))
  const rest=r.unknown?(r.remaining||[]).map(link=>todo.get(link)).filter(Boolean):[]
  modal('本次沟通结果',`<b>${esc(summary)}</b><p role=status style="color:#ac490f">${esc(r.error)}</p>${details}<p>页面记录不代表送达或已读。请到官网消息核对，结果未知不会自动重发。</p><button class=on onclick="dlg.close();host('messages')">官网消息 ↗</button> <button onclick="dlg.close();render(5)">沟通记录</button> ${rest.length?'<button id=reviewRest>只继续未执行的 '+rest.length+' 家 →</button>':''}`)
  if(rest.length)$('#reviewRest').onclick=()=>{dlg.close();openReview(rest)}
  return
 }
 showStatus('请确认投递名单 · 尚未发送')
 const list=withFirmLocks(()=>r.jobs.filter(t=>batchLocal(t,'inspect')))
 const hasAI=Boolean(typeof config==='object'&&config?.endpoint&&config?.model)
 const expCount=typeof enabledExperiences==='function'?enabledExperiences().length:0
 const pCount=typeof profileObject==='function'?Object.keys(profileObject()).length:0
 const hasPersonal=expCount>0||pCount>0
 const currentTone=typeof tone==='function'?tone():''
 const isGeneric=s=>!s||!s.trim()||/^(?:您好，请问.{1,60}目前还在招吗？想了解一下(?:实习的工作内容和到岗要求|岗位的具体要求)。|你好，看到.{1,60}，(?:请问这边收实习生吗|方便发份简历看看吗))$/.test(s.trim())
 const isStaleTone=j=>Boolean(j?.autoText&&j.autoText===j.msg&&j.draftStyle&&currentTone&&j.draftStyle!==currentTone)
 const statusTag=j=>isStaleTone(j)?'旧风格生成（将按最新全局风格更新）':j.why?'Agent 已定制 · 选用：'+j.why:(!isGeneric(j.msg)?'已保存自定义话术':hasPersonal?'已按个人经历匹配（可点 Agent 深度改写）':'通用模板（建议配置经历让 Agent 定制）')
 modal('确认投递 · '+who,`<p>按勾选的公司和岗位逐家发送，不限定招聘人。岗位不符或已有沟通会跳过。</p>${details}
 <div class=agentBar id=realAgentBar>
  <div class=agentBarInfo>
   <b>Agent 话术定制</b>
   <small id=realGenStatus role=status>${hasAI?(hasPersonal?'已连接 '+esc(config.model)+' · 启用经历 '+expCount+' 条'+(pCount?' + 画像 '+pCount+' 项':''):'已连接 '+esc(config.model)+' · 建议先去用户中心添加个人经历'):(hasPersonal?'未配置 AI 接口，已按你的个人经历与全局风格本地生成':'尚未配置 AI 接口与个人经历，当前为通用模板')}</small>
   ${currentTone?`<small style="color:#4b6a70">当前全局风格：${esc(currentTone.slice(0,68))}${currentTone.length>68?'…':''}</small>`:''}
  </div>
  <div class=row style="gap:6px;flex-wrap:wrap">
   ${hasAI?'<button type=button id=regenAllReal class=on>Agent 全部重写</button><button type=button id=stopGenReal hidden>停止生成</button>':'<button type=button id=goAICfg>去配置 AI →</button>'}
   <button type=button id=goAgentTone>调教 Agent 风格</button>
   ${!hasPersonal?'<button type=button id=goUserExp>去填个人经历 →</button>':''}
  </div>
 </div>
 ${list.map((t,i)=>{const j=approvedJob(t);return `<article><div class=row style="gap:8px;align-items:center"><label style="flex:1;min-width:0"><input class=pickReal type=checkbox checked> ${i+1}. <b>${esc(t.company)} · ${esc(t.title)}</b></label>${hasAI?`<button type=button class=rewriteReal data-idx="${i}" style="padding:4px 10px;font-size:12px">Agent 重写</button>`:''}</div>
 <p style="margin:6px 0 4px">${esc(j.city)} · ${esc(educationOf(j))} · ${categoryOf(j)} · ${esc(relevance(db.role,j).label||'直接匹配')}</p>
 <small class=rowWhy style="display:block;margin-bottom:6px;color:var(--accent-ink)">${esc(statusTag(j))}</small>
 <textarea maxlength=500 aria-label="最终话术">${esc(draftFor(j))}</textarea></article>`}).join('')}
 <div class=sendFooter><small>确认后将真实联系所选岗位的当前招聘人。BOSS 可能先发默认招呼并展示在线简历，不发附件。第三方代发许可未确认，可能限制账号，请仅在平台允许时使用。</small>
 <p id=realStatus role=status></p><button id=realConfirm class=on disabled>确认并发送</button> <button type=button onclick="dlg.close()">取消</button></div>`)
 const btn=$('#realConfirm'),rows=[...dlg.querySelectorAll('article')]
 let genBusy=false,genCancelled=false
 dlg.onclose=()=>{genCancelled=true;dlg.onclose=null}
 const jumpFromModal=go=>{
  const links=list.map(t=>t.link)
  if(typeof pushNav==='function')pushNav(currentNavEntry({reopenReview:links,label:'确认投递'}))
  dlg.close()
  navSkipPush=true;try{go()}finally{navSkipPush=false}
  updateAppBackBtn()
 }
 if($('#goAICfg'))$('#goAICfg').onclick=()=>jumpFromModal(()=>render(4))
 if($('#goAgentTone'))$('#goAgentTone').onclick=()=>jumpFromModal(()=>{page=3;userTab='agent';markPage(3);userCenterScreen('agent')})
 if($('#goUserExp'))$('#goUserExp').onclick=()=>jumpFromModal(()=>{page=3;userTab='profile';markPage(3);userCenterScreen('profile')})
 function read(){
  if(!firmLocks)return withFirmLocks(read)
  const jobs=[],seen=new Set()
  let error=''
  rows.forEach((el,i)=>{
   if(!el.querySelector('input').checked)return
   const msg=el.querySelector('textarea').value.trim()
   const t={...list[i],msg}
   if(!msg||msg.length>500||!batchLocal(list[i],'inspect'))error='第 '+(i+1)+' 项为空、过长或状态有变化'
   if(seen.has(normalize(msg)))error='第 '+(i+1)+' 项话术重复，请调整或取消勾选'
   seen.add(normalize(msg));jobs.push(t)
  })
  btn.textContent=genBusy?'Agent 正在生成话术…':'确认并发送 · '+jobs.length+' 家'
  $('#realStatus').textContent=genBusy?'正在按你的个人经历为每个岗位定制话术，生成完成后即可发送…':(error||'仅处理已勾选的 '+jobs.length+' 家，未勾选项保留在清单。')
  btn.disabled=genBusy||!!error||!jobs.length||batchWorking
  return jobs
 }
 async function runAgentFor(indices){
  if(!hasAI||genBusy||!indices.length)return
  const targets=indices.map(i=>({i,j:approvedJob(list[i]),el:rows[i]})).filter(x=>x.j&&x.el)
  if(!targets.length)return
  genBusy=true;genCancelled=false
  const regenBtn=$('#regenAllReal'),stopBtn=$('#stopGenReal'),st=$('#realGenStatus')
  if(regenBtn)regenBtn.disabled=true
  if(stopBtn){stopBtn.hidden=false;stopBtn.disabled=false}
  rows.forEach(el=>{const b=el.querySelector('.rewriteReal');if(b)b.disabled=true})
  read()
  let done=0
  try{
   const items=targets.map((x,k)=>inputs(x.j,k))
   await writeMessages(items,undefined,false,{
    skipConfirm:true,
    active:()=>!genCancelled&&dlg.open,
    status:s=>{if(st)st.textContent='Agent 定制中（'+done+'/'+targets.length+'）· '+s},
    accept:(k,d)=>{
     const t=targets[k]
     saveDraft(t.j,d);save();done++
     const ta=t.el.querySelector('textarea'),why=t.el.querySelector('.rowWhy')
     if(ta)ta.value=d.text
     if(why)why.textContent='Agent 已定制 · 选用：'+(d.why||'个人画像')
     if(st)st.textContent='Agent 定制中 · 已完成 '+done+' / '+targets.length+' 家'
     read()
    }
   })
   if(st)st.textContent='Agent 已根据你的个人经历完成 '+done+' 家话术定制 ✓'
  }catch(err){
   if(st)st.textContent=(genCancelled?'已停止生成（已完成 '+done+' 家）':'Agent 生成中断：'+err.message)
  }finally{
   genBusy=false
   if(regenBtn)regenBtn.disabled=false
   if(stopBtn)stopBtn.hidden=true
   rows.forEach(el=>{const b=el.querySelector('.rewriteReal');if(b)b.disabled=false})
   if(dlg.open)read()
  }
 }
 if($('#stopGenReal'))$('#stopGenReal').onclick=()=>{genCancelled=true;$('#stopGenReal').disabled=true}
 if($('#regenAllReal'))$('#regenAllReal').onclick=()=>{
  const picked=rows.map((el,i)=>el.querySelector('input').checked?i:-1).filter(i=>i>=0)
  runAgentFor(picked.length?picked:list.map((_,i)=>i))
 }
 rows.forEach((el,i)=>{
  el.querySelector('input').onchange=read
  el.querySelector('textarea').oninput=read
  const rb=el.querySelector('.rewriteReal')
  if(rb)rb.onclick=()=>runAgentFor([i])
 })
 btn.onclick=()=>{
  const jobs=read()
  if(!btn.disabled&&dlg.open){
   btn.disabled=true
   for(const t of jobs){const j=approvedJob(t);if(j){j.msg=t.msg;delete j.autoText}}
   save()
   sendBatchCommand('send',jobs,r.token)
  }
 }
 read()
 // Automatically run Agent for items without custom scripts (or using an outdated global style) when AI & personal info are configured.
 if(hasAI&&hasPersonal){
  const missing=list.map((t,i)=>{const j=approvedJob(t);return isGeneric(j?.msg)||isStaleTone(j)?i:-1}).filter(i=>i>=0)
  if(missing.length)runAgentFor(missing)
 }
}
