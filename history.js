let historyFilter='全部记录',historyQuery=''
function jobURL(j){
 const zl=String(j.link||'').match(/^https:\/\/(?:www\.zhaopin\.com\/jobdetail|jobs\.zhaopin\.com)\/([\w-]+)\.html?(?=[?#]|$)/)
 if(zl)return 'https://www.zhaopin.com/jobdetail/'+zl[1]+'.htm'
 const m=String(j.link||'').match(/^https:\/\/www\.zhipin\.com\/job_detail\/[\w~-]+\.html(?=[?#]|$)/)
 return m?.[0]||''
}
function sameFirm(a,b){return normalize(a.company||'')===normalize(b.company||'')}
function duplicate(a,b){
 return (!!jobURL(a)&&jobURL(a)===jobURL(b))||(sameFirm(a,b)&&normalize(a.title)===normalize(b.title))
}
function contactStatus(j){
 if(j.state==='待核对')return '待核对'
 if(j.state==='结果未知'||j.resumeNote==='简历发送待核实')return '结果未知'
 if(j.state==='仅默认招呼'||j.state==='平台已沟通，话术待发')return '仅默认招呼'
 if(j.state==='已确认自定义消息')return '页面显示自定义消息'
 if(j.state==='自行发送')return '自行发送'
 if(['已有沟通','已沟通'].includes(j.state)||j.cardContacted||/(?:^|\s)(?:已沟通|继续沟通)(?:\s|$)/.test(j.note||''))return '已有沟通'
 if(j.state==='待投递')return '待投递'
 if(j.state==='待沟通')return '待沟通'
 if(['待确认','已跳过','岗位已关闭','官网沟通按钮不可用'].includes(j.state))return '未操作'
 if(['笔试','面试','Offer','已结束','已投递'].includes(j.state))return '后续跟进'
 return '结果未知'
}
function deliveryKind(j){
 if(j.zlReceipt)return '智联已投递'
 if(j.resumeNote==='已发送简历'||j.sentAt)return '附件已发'
 if(j.state==='已投递'||j.markedAt)return '手动标记'
 const status=contactStatus(j)
 return j.state==='待确认'&&status==='未操作'?'':status
}
function countedSubmission(j){return ['附件已发','手动标记','智联已投递'].includes(deliveryKind(j))}
function locked(j){return !['已跳过','官网沟通按钮不可用'].includes(j.state)&&!!deliveryKind(j)}
function unsentState(j){return ['待沟通','已跳过','官网沟通按钮不可用'].includes(j.state)}
function canReselect(j){
 return unsentState(j)&&!countedSubmission(j)&&j.resumeNote!=='简历发送待核实'&&!blocked(j,true)
}
function releaseQueue(links){
 let n=0
 for(const j of db.jobs){
  if(j.state==='待沟通'&&(!links||links.includes(j.link))){
   delete j.queuedAt;j.state='待确认';j.updatedAt=Date.now()
   ;(j.log??=[]).push(new Date().toLocaleString()+' 退回岗位库')
   n++
  }
 }
 if(n){
  chosen.clear();save()
  if(page===6&&!batchWorking)queueScreen()
  if(page===1)showJobs()
  if(page===0)updateStats()
  markPage(page)
  showStatus('已将 '+n+' 家未发岗位退回岗位库，可重新选择')
 }
 return n
}
function queueMatches(j){return degreeMatch(j)&&relevance(db.role,j).rank<9}
function pendingJobs(){
 return db.jobs.filter(j=>j.state==='待核对'||(j.state==='待沟通'&&queueMatches(j))).sort((a,b)=>(b.state==='待核对')-(a.state==='待核对')||a.queuedAt-b.queuedAt)
}
function addQueue(ids){
 if(!ids.length)return chosen.size?emptyBatch():showStatus('请先勾选岗位或点击批量选择')
 let count=0
 const excluded=[]
 const accepted=[],firms=new Set(),urls=new Set(db.jobs.filter(x=>locked(x)&&x.state!=='待沟通').map(jobURL).filter(Boolean))
 withFirmLocks(()=>{
  for(const i of ids){
   const j=db.jobs[i]
   if(!j||jobSource(j)!=='boss')continue
   const key=normalize(j.company||''),url=jobURL(j)
   if((!selectable(j)&&!canReselect(j))||firms.has(key)||urls.has(url)){
    excluded.push(j.company+' · '+(blocked(j,true)||'已有记录或重复岗位'));continue
   }
   firms.add(key);urls.add(url);accepted.push(j)
  }
 })
 for(const j of accepted){
  if(j.state!=='待沟通'){
   j.queuedAt=Date.now()+count++
   j.state='待沟通'
   j.updatedAt=Date.now()
   ;(j.log??=[]).push(new Date().toLocaleString()+' 加入待沟通清单')
  }else{
   count++
  }
 }
 chosen.clear();save();render(6)
 const info=document.createElement('p')
 info.textContent='已加入 '+count+' 家'+(excluded.length?'，已排除 '+excluded.join('、'):'')
 main.prepend(info)
 return accepted
}
function launchQueue(){
 if(pendingJobs().length)return render(6)
 if(page===1&&chosen.size)return addQueue([...chosen])
 render(1);showStatus('请选择岗位，再加入待沟通清单')
}
function continueBatch(){
 addQueue(db.jobs.map((j,i)=>db.remaining.includes(j.link)?i:-1).filter(i=>i>=0))
}
function outcome(i,state){
 const j=db.jobs[i]
 if(!j||!['仅默认招呼','自行发送','结果未知','已有沟通'].includes(state))return
 if(state!=='结果未知'&&!confirm('确认已在官网核对「'+j.company+' · '+j.title+'」为「'+state+'」？只更新本机记录。'))return
 j.verifiedAt=state==='结果未知'?null:Date.now()
 result(j.link,state)
}
function verifyButtons(i){
 return `<button onclick="host('messages')">去消息中心核对 ↗</button>
 <button onclick="outcome(${i},'仅默认招呼')">仅默认招呼</button>
 <button class=on onclick="outcome(${i},'自行发送')">标记已核对 · 已自行发送</button>
 <button onclick="outcome(${i},'结果未知')">结果未知</button>`
}
function pickLocalExperience(j){
 const list=typeof enabledExperiences==='function'?enabledExperiences():[]
 if(!list.length)return null
 const hay=typeof normalizeBoundary==='function'?normalizeBoundary([j.title,j.note,j.jd].join(' ')):String((j.title||'')+' '+(j.note||'')+' '+(j.jd||'')).toLowerCase()
 const hash=Array.from(String(j.company||'')+String(j.title||'')).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7)
 let best=null,bestScore=-1
 list.forEach((e,idx)=>{
  let score=0
  const tags=String(e.tags||'').split(/[,，、;；/／|\s]+/).map(s=>s.trim()).filter(s=>s.length>=2)
  for(const t of tags)if(typeof includesTerm==='function'?includesTerm(hay,t):hay.includes(t.toLowerCase()))score+=3
  const titleWords=String(e.title||'').split(/[\s,，、/／·\-]+/).filter(s=>s.length>=2)
  for(const w of titleWords)if(hay.includes(w.toLowerCase()))score+=2
  if(score>bestScore||(score===bestScore&&((idx+hash)%list.length)<((list.indexOf(best)+hash)%list.length))){best=e;bestScore=score}
 })
 return best
}
function draftFor(j){
 if(j.msg&&j.msg.trim())return j.msg
 const exp=pickLocalExperience(j)
 const p=typeof profileObject==='function'?profileObject():{}
 const hasProfile=Object.keys(p).length>0
 const isIntern=categoryOf(j)==='实习'
 const style=typeof tone==='function'?tone():''
 const wantIntern=db.kind==='实习'||(typeof wantsIntern==='function'&&wantsIntern(style))
 const skipProjects=/(?:不要|不用|别|不|禁止|去掉|省略).{0,5}(?:写|提|带|放|含)?.{0,4}(?:项目|经历)/.test(style)
 const noHello=/(?:不要|不用|别|去掉|禁止|不以).{0,5}(?:您好|问候|打招呼)/.test(style)
 const concise=/简短|两句以内|省略客套/.test(style)
 const maxMatch=style.match(/(\d{1,3})\s*(?:个)?字(?:以内|内|以下)|(?:不超过|最多|控制在|限)\s*(\d{1,3})\s*(?:个)?字/)
 const maxLen=maxMatch?Math.max(25,Number(maxMatch[1]||maxMatch[2])):200
 const endingMatch=style.match(/(?:结尾(?:写|用|加上|加|是)|最后(?:写|加上|加))\s*[“「"]([^”」"]+)[”」"]/)
 const customEnd=endingMatch?endingMatch[1].trim():''
 if((exp&&!skipProjects)||hasProfile){
  const hash=Array.from(String(j.company||'')+String(j.title||'')).reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,5)
  const hello=noHello?'':['你好，','你好，看到你们在招','你好，看了下'][hash%3]
  const introHead=hello==='你好，'?'你好，看到'+j.company+'的'+j.title:hello?hello+j.company+'的'+j.title:'看到'+j.company+'的'+j.title
  const parts=[introHead]
  if(!concise&&(p['身份学历']||p['学校专业']))parts.push('我'+[p['身份学历'],p['学校专业']].filter(Boolean).join(' '))
  if(exp&&!skipProjects){
   const snippet=String(exp.detail||exp.title||'').replace(/[。！!]+$/,'').slice(0,concise?30:48)
   parts.push('之前做过'+snippet)
  }else if(p['核心技能']){
   const matched=typeof profileSkillHits==='function'?profileSkillHits(j):[]
   const skills=matched.length?matched.slice(0,3):String(p['核心技能']).split(/[,，、\s]+/).filter(Boolean).slice(0,concise?2:3)
   if(skills.length)parts.push('平时用'+skills.join('、')+'比较多')
  }
  if(!concise&&p['到岗时间'])parts.push(String(p['到岗时间']).replace(/[。！!]+$/,''))
  const defaultAsks=wantIntern&&!isIntern?['这边收实习生吗','请问这个岗接收实习吗']:['方便发份简历看看吗','可以发份简历聊聊吗']
  const ask=customEnd||defaultAsks[hash%defaultAsks.length]
  let out=parts.join('，')+'，'+ask
  if(Array.from(out).length>maxLen){
   const compact=(noHello?'':'你好，')+j.company+j.title+(exp&&!skipProjects?'，做过'+String(exp.title||exp.detail||'').slice(0,18):'')+'，'+ask
   out=Array.from(compact).length<=maxLen?compact:Array.from(compact).slice(0,maxLen).join('')
  }
  return out
 }
 const fallback=(noHello?'':'你好，')+'看到'+j.company+'的'+j.title+'，'+(customEnd||(wantIntern&&!isIntern?'请问这边收实习生吗':'方便发份简历看看吗'))
 return Array.from(fallback).length<=maxLen?fallback:Array.from(fallback).slice(0,maxLen).join('')
}
function batchPreview(){
 const list=pendingJobs().filter(j=>j.state==='待沟通')
 modal('批次预览 · '+list.length+' 家',`<p>草稿修改自动保存。返回后点「去确认发送」即可查看最终名单。</p>
 ${list.map(j=>`<article><b>${sourceLabel(j)} · ${esc(j.company)} · ${esc(j.title)}</b>
 <p>${esc(j.city)} · ${esc(educationOf(j))}</p>
 <textarea maxlength=500 aria-label="沟通草稿">${esc(draftFor(j))}</textarea>
 <button>移出本批</button></article>`).join('')}
 <button id=doneBatch class=on>保存并返回清单</button>`)
 dlg.querySelectorAll('article').forEach((el,k)=>{
  const j=list[k],field=el.querySelector('textarea')
  field.oninput=()=>{j.msg=field.value;delete j.autoText;save()}
  el.querySelector('button').onclick=()=>{result(j.link,'待确认');batchPreview()}
 })
 $('#doneBatch').onclick=()=>dlg.close()
 dlg.onclose=()=>{dlg.onclose=null;if(page===6)queueScreen()}
}
function queueScreen(){
 const todo=pendingJobs(),j=todo[0]
 const unsentCount=db.jobs.filter(x=>x.state==='待沟通').length
 main.innerHTML=`<article><div class=row><h2>BOSS 待沟通清单 · ${todo.length}</h2><button class=push onclick="render(1)">添加岗位</button>${unsentCount?'<button id=releaseAll type=button>全部退回岗位库 ('+unsentCount+')</button>':''}<button onclick="render(5)">沟通记录</button></div>
 ${degreeControl()}<div class=row><button id=reviewNow class=on onclick="openReview()">去确认发送 →</button><button id=previewList>预览 / 编辑本批</button></div><small>直接查看名单和话术。确认后每次只打开一家，核对通过就发，不符合就跳过。未发送的岗位随时可退回岗位库重新选择。</small></article>`
 bindDegree()
 if($('#releaseAll'))$('#releaseAll').onclick=()=>{if(confirm('将 '+unsentCount+' 家尚未发送的岗位全部退回岗位库重新选择？'))releaseQueue()}
 $('#previewList').insertAdjacentHTML('afterend',' <button id=offlineTest>离线演练</button>')
 $('#offlineTest').onclick=replayPanel
 $('#previewList').onclick=batchPreview
 const hidden=db.jobs.filter(x=>x.state==='待沟通'&&!queueMatches(x)).length
 if(hidden)main.insertAdjacentHTML('beforeend','<p>职位方向或学历条件已隐藏 '+hidden+' 家，原清单仍保留。待核对记录始终显示。 <button onclick="render(1)">调整筛选</button></p>')
 if(!j){
  main.insertAdjacentHTML('beforeend','<article><h3>暂无待复核岗位</h3><p>已沟通和结果未知的岗位保留在沟通记录中。</p><button class=on onclick="render(1)">去岗位库选择</button></article>')
  return
 }
 const i=db.jobs.indexOf(j),pending=j.state==='待核对'
 const issue=blocked(j,true)||(/已关闭|已下线/.test(j.note)?'岗位已关闭':'')
 const draft=draftFor(j)
 main.insertAdjacentHTML('beforeend',`<article>
 <div class=row><i>${pending?'待核对':'未操作'}</i><b>${esc(j.company)}</b><small class=push>${esc(j.city)} · ${categoryOf(j)} · ${esc(educationOf(j))}</small></div>
 <h2>${esc(j.title)}</h2><p>${esc(j.note)}</p>
 <small style="overflow-wrap:anywhere">${esc(jobURL(j))}</small>
 <p>沟通草稿 · 仅本机保存</p><textarea id=copyDraft maxlength=500 ${pending?'readonly':''}>${esc(draft)}</textarea>
 <p id=copyStatus role=status>${pending?'已打开原岗，尚未确认是否发送。请检查官网记录，避免重复联系。':esc(issue)||'请核对公司和岗位。官网的立即沟通可能直接发出默认招呼。'}</p>
 <div class=row>${pending?verifyButtons(i):`<button id=copyOpen class=on ${issue?'disabled':''}>复制草稿并打开原岗 ↗</button>
 <button id=manualOpen hidden>已手动复制，打开原岗 ↗</button><button id=writeDraft>AI 试写</button>`}
 <button id=skipOne>${pending?'暂不确定，下一家':'跳过 / 下一家'}</button></div></article>
 <article><b>接下来 · ${todo.length-1} 家</b>${todo.slice(1,5).map(x=>'<p>'+esc(x.company+' · '+x.title)+'</p>').join('')}</article>`)
 const field=$('#copyDraft'),status=$('#copyStatus')
 $('#skipOne').onclick=()=>pending?outcome(i,'结果未知'):result(j.link,'已跳过')
 if(pending)return
 field.oninput=()=>{j.msg=field.value;delete j.autoText;save();$('#manualOpen').hidden=true}
 $('#writeDraft').onclick=async e=>{
  const before=field.value,trial={value:''}
  await previewJob(j,db.intro,e.currentTarget,status,trial)
  if(field.isConnected&&trial.value&&field.value===before){field.value=trial.value;field.oninput()}
 }
 const open=()=>{
  if(!field.isConnected||j.state!=='待沟通'||issue||blocked(j,true)||!field.value.trim())return
  j.msg=field.value;result(j.link,'待核对')
  host('job:'+jobURL(j))
 }
 $('#manualOpen').onclick=open
 $('#copyOpen').onclick=async e=>{
  if(!field.value.trim()){status.textContent='请先填写草稿';field.focus();return}
  const text=field.value,b=e.currentTarget
  b.disabled=true
  try{await navigator.clipboard.writeText(text)}
  catch{
   if(field.isConnected){field.focus();field.select();status.textContent='未能访问剪贴板。请按 Ctrl+C 手动复制，再打开原岗。';$('#manualOpen').hidden=false;b.disabled=false}
   return
  }
  if(field.value===text)open()
  else b.disabled=false
 }
}
function historyScreen(){
 main.innerHTML=`<article><div class=row><h2>${isZL()?'投递与沟通记录':'沟通记录'}</h2><button class=push onclick="host('inspect')">查看上次页面</button><button onclick="host(isZL()?'zlMessages':'messages')">${isZL()?'智联投递进度 ↗':'BOSS 消息 ↗'}</button></div>
 <small>自行发送由本人核对后标记。仅默认招呼、结果未知和已有沟通不会重新入队。</small>
 <div id=lastRun></div><div id=deliveryTabs class=row></div>
 <input id=historySearch placeholder="搜索公司、职位或城市" style="width:100%;margin-top:14px"></article><div id=deliveryRows></div>`
 $('#historySearch').value=historyQuery
 $('#historySearch').oninput=e=>{historyQuery=e.target.value;drawHistory()}
 drawHistory()
}
function drawHistory(){
 if(!$('#deliveryTabs'))return
 const all=db.jobs.map((j,i)=>({j,i,type:deliveryKind(j)})).filter(x=>x.type)
 all.sort((a,b)=>(b.j.updatedAt||0)-(a.j.updatedAt||0)||b.i-a.i)
 $('#lastRun').textContent=''
 if(db.zlSummary)$('#lastRun').innerHTML='<details><summary>最近一次智联投递结果</summary><pre>'+esc(db.zlSummary)+'</pre></details>'
 if(db.batchSummary)$('#lastRun').innerHTML+='<details><summary>最近一次 BOSS 批次结果</summary><pre>'+esc(db.batchSummary)+'</pre></details>'
 if(db.lastRun){
  const old=document.createElement('details')
  old.innerHTML='<summary>上次旧版记录</summary><p>'+esc(db.lastRun)+'</p>'
  $('#lastRun').append(old)
 }
 if(db.remaining?.length&&db.jobs.some(j=>db.remaining.includes(j.link)&&selectable(j))){
  const next=document.createElement('button');next.textContent='旧版未执行岗位加入清单';next.onclick=continueBatch;$('#lastRun').append(next)
 }
 const tabs=$('#deliveryTabs');tabs.replaceChildren()
 for(const label of ['全部记录',...new Set(all.map(x=>x.type))]){
  const b=document.createElement('button')
  b.textContent=label+' '+all.filter(x=>label==='全部记录'||x.type===label).length
  b.className=label===historyFilter?'on':''
  b.onclick=()=>{historyFilter=label;drawHistory()};tabs.append(b)
 }
 const rows=all.filter(({j,type})=>(historyFilter==='全部记录'||type===historyFilter)&&textSearch(j,historyQuery))
 $('#deliveryRows').innerHTML=rows.map(({j,i,type})=>`<article><div class=row><b>${sourceLabel(j)} · ${esc(j.company)} · ${esc(j.title)}</b><small>${esc(j.city)}</small><strong class=push>${type}</strong></div>
 <p>${esc(j.state)} · ${esc(j.resumeNote||'无附件发送记录')}</p><small>${esc(j.log?.at(-1)||'')}</small>
 <div class=row><button onclick="edit(${i})">详情与记录</button>${jobURL(j)?'<a target="_blank" href="'+esc(jobURL(j))+'">查看原岗 ↗</a>':''}
 ${jobSource(j)==='boss'&&['结果未知','待核对','仅默认招呼','已有沟通'].includes(type)?verifyButtons(i):''}
 ${['已跳过','官网沟通按钮不可用','待沟通'].includes(j.state)?'<button onclick="result(db.jobs['+i+'].link,\'待确认\')">恢复到岗位库</button>':''}</div></article>`).join('')||'<article>没有符合条件的记录。</article>'
}
