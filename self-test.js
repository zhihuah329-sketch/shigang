async resume=>{
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)}
 const click=s=>{assert($(s),'missing '+s);$(s).click()}
 async function preview(){
  for(let n=0;n<50&&(!dlg.open||!$('#realConfirm'));n++)await new Promise(r=>setTimeout(r,25))
  assert(dlg.open&&$('#realConfirm')&&window.checkedBatch?.batchAction==='review','offline local preview')
  const plan=window.checkedBatch;window.checkedBatch=null
  return plan
 }
 assert(dlg.open&&/v\d+\.\d+\.\d+/.test($('nav').innerText),'version or welcome')
 async function assertTarget(i){
  for(let n=0;n<35&&window.checkedURL!==job(i).link;n++)await new Promise(r=>setTimeout(r,30))
  assert(window.checkedURL===job(i).link,'native route '+i)
 }
 click('#skip')
 const job=(n,title='硬件实习生')=>({title,note:'实习',city:'测试城市',company:'虚构企业'+n,link:'https://www.zhipin.com/job_detail/test'+n+'.html'})
 if(!resume){
  choosePlatform('zl')
  zlWho='测试智联账号'
  assert(isZL()&&$('#searchNow').innerText.includes('智联')&&!$('#begin'),'Zhaopin home')
  const testLink='https://www.zhaopin.com/jobdetail/CC111J222.htm'
  host('job:'+testLink)
  for(let n=0;n<40&&window.checkedURL!==testLink;n++)await new Promise(r=>setTimeout(r,25))
  assert(window.checkedURL===testLink,'Zhaopin native link')
  window.checkedURL=null
  render(1)
  collect([{...job(1),link:testLink},{...job(2),link:'https://www.zhaopin.com/jobdetail/CC222J333.htm'}])
  click('#quickApply')
  for(let n=0;n<50&&!$('#zlConfirm');n++)await new Promise(r=>setTimeout(r,25))
  assert(window.checkedBatch?.batchAction==='zlReview'&&window.checkedBatch.jobs.length===2&&dlg.open,'Zhaopin review')
  window.checkedBatch=null
  click('.zlPick');click('#zlConfirm')
  for(let n=0;n<50&&(!window.checkedBatch||batchWorking);n++)await new Promise(r=>setTimeout(r,25))
  assert(window.checkedBatch?.batchAction==='zlSend'&&window.checkedBatch.jobs.length===1&&window.checkedBatch.jobs[0].link!==testLink,'Zhaopin final approval')
  assert(zlPending().length===2&&pendingJobs().length===0,'separate platform queues')
  window.checkedBatch=null;dlg.close();db.jobs=[];delete db.zlSummary;render(0)
  choosePlatform('boss')
  click('#begin')
  assert(page===1,'home route')
  collect([job(30,'财务助理实习生'),job(31,'文物修复师实习生'),job(32,'软件开发实习生')])
  $('#libraryRole').value='会计，文物保护与修复';click('#setRole');selectBatch()
  assert(onlyMatch&&chosen.size===2&&chosen.has(0)&&chosen.has(1)&&$('#cards').children.length===2,'unrestricted role input')
  click('#allRoles')
  selectBatch();assert(!db.role&&chosen.size===3,'clear saved role')
  who='测试账号'
  db.jobs[0].cardRecruiter='陈女士';db.jobs[1].cardRecruiter='戴先生'
  addQueue([2]);render(1)
  assert(!chosen.size,'start without explicit selection')
  click('#quickApply')
  const plan=await preview()
  assert(plan.jobs.length===2&&plan.jobs[0].link===job(30).link&&plan.jobs[1].link===job(31).link,'quick apply mixed old queue')
  assert(!window.checkedBatch&&dlg.innerText.includes('虚构企业30')&&!dlg.innerText.includes('陈女士'),'no contact before final click')
  click('.pickReal');click('#realConfirm')
  for(let n=0;n<40&&!window.checkedBatch;n++)await new Promise(r=>setTimeout(r,25))
  assert(window.checkedBatch?.batchAction==='send'&&window.checkedBatch.jobs.length===1&&window.checkedBatch.jobs[0].link===job(31).link,'unchecked target leaked')
  window.checkedBatch=null;setBatchWorking(false)
  db.jobs.forEach(j=>j.state='待确认');render(1)
  click('[data-job="0"]');click('#quickApply')
  const single=await preview()
  assert(single.jobs.length===1&&single.jobs[0].link===job(30).link,'explicit selection')
  batchFinished({jobs:[],notes:['沟通按钮不唯一'],total:1,skipped:1,completed:0,unknown:0})
  assert(dlg.innerText.includes('未联系任何人')&&!$('#realConfirm'),'no recipients')
  dlg.close();window.checkedBatch=null;who='';render(1)
  db.jobs=[];chosen.clear()
  db.broadMode=false;db.kind='实习';db.role='硬件工程师';db.city='';category='实习'
  collect([job(0),job(1,'PCB设计实习生'),job(2,'电路设计实习生'),{...job(3,'研发实习生'),note:'实习 PCB 原理图'},job(4),job(5),job(6),job(7,'硬件经理'),job(0),{...job(0),link:job(9).link}])
  assert(db.jobs.length===8,'dedup')
  db.jobs.forEach((j,i)=>j.education=['本科','本科及以上','学历不限','本科','本科','硕士','博士',''][i])
  assert(educationOf({title:'本科辅导老师',note:'本科辅导老师 不限'})==='未标注','title is not degree')
  assert(educationOf({title:'助理',note:'助理 学历要求：大专'})==='大专','legacy education')
  function chooseDegree(d){$('#degree').value=d;$('#degree').onchange()}
  chooseDegree('学历不限')
  assert(db.jobs.filter(visibleJob).length===1,'explicit unlimited')
  chooseDegree('未标注')
  assert(db.jobs.filter(visibleJob).length===1,'missing degree')
  chooseDegree('本科')
  assert(db.jobs.filter(visibleJob).length===4&&degreeMatch(db.jobs[1]),'degree minimum')
  click('#includeAny')
  result(job(5).link,'已有沟通')
  result(job(6).link,'结果未知')
  db.jobs[6].memo='保留旧备注'
  db.jobs[6].log.push('旧版手动记录')
  db.lastRun='旧版模拟批次'
  db.jobs[7].note='社招 3-5年'
  filter='硬件';showJobs();selectBatch()
  assert($('#cards').innerText.includes('相关方向')&&$('#cards').innerText.includes('技能匹配')&&document.querySelectorAll('#cards [data-job]:checked').length===5,'fuzzy match in library')
  assert(chosen.size===5&&!chosen.has(5)&&!chosen.has(6),'selection guards')
  addQueue([...chosen]);assert(pendingJobs().length===5,'queue count')
  assert(batchValidate(pendingJobs(),'inspect')&&!batchValidate([...pendingJobs(),db.jobs[6]],'inspect'),'snapshot checks')
  render(1);$('#libraryRole').value='财务';click('#setRole')
  assert(!pendingJobs().length&&db.degree==='本科'&&db.kind==='实习','switch role filters')
  $('#libraryRole').value='硬件工程师';click('#setRole')
  filter='硬件';showJobs();render(6)
  assert(pendingJobs().length===5,'restore filtered queue')
  const prior=JSON.stringify(db)
  click('#offlineTest')
  click('#runLocal')
  click('#runLocal')
  for(let n=0;n<80&&!$('#haltLocal').disabled;n++)await new Promise(r=>setTimeout(r,60))
  assert($('#progressLocal').textContent.includes('自定义消息 10 条'),$('#progressLocal').textContent)
  dlg.close()
  await new Promise(r=>setTimeout(r,60))
  click('#offlineTest')
  $('#scenario').value='unknown'
  click('#runLocal')
  for(let n=0;n<25&&!$('#haltLocal').disabled;n++)await new Promise(r=>setTimeout(r,60))
  assert($('#progressLocal').textContent.includes('未执行 8 家'),'batch stop')
  dlg.close()
  await new Promise(r=>setTimeout(r,60))
  for(const scenario of ['noName','newName']){
   const sample=replayItem({id:1,title:'硬件实习生',company:'虚构企业',recruiter:'原招聘人',msg:'本地验证'},scenario)
   assert(sample.ok&&sample.clicks===1,'position-only '+scenario+' '+sample.reason)
  }
  for(const scenario of ['changed','default','duplicate','limit','unknown']){
   const check=replayItem({id:1,title:'硬件实习生',company:'虚构企业',recruiter:'测试员',msg:'本地验证'},scenario)
   assert(!check.ok&&check.clicks===(scenario==='unknown'?1:0),'guard '+scenario)
  }
  assert(JSON.stringify(db)===prior,'local test changed real records')
  chooseDegree('硕士');assert(pendingJobs().length===1&&pendingJobs()[0]===db.jobs[2],'include unlimited')
  click('#includeAny');assert(!pendingJobs().length,'queue filter')
  chooseDegree('本科');click('#includeAny')
  click('#previewList')
  assert(dlg.querySelectorAll('textarea').length===5,'preview rows')
  const draft=dlg.querySelector('textarea')
  draft.value='预览保存';draft.oninput();click('#doneBatch')
  await new Promise(r=>setTimeout(r,60))
  assert($('#copyDraft').value==='预览保存','preview edit')
  const field=$('#copyDraft');field.value='仅供本地验证';field.oninput()
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied')}}})
  click('#copyOpen');await new Promise(r=>setTimeout(r,30))
  assert(!$('#manualOpen').hidden&&field.selectionEnd===field.value.length&&db.jobs[0].state==='待沟通','clipboard fallback')
  click('#manualOpen')
  await assertTarget(0)
  assert(db.jobs[0].state==='待核对'&&$('#copyDraft').readOnly,'pending after handoff')
 }else{
  assert(db.degree==='本科'&&db.includeAny&&pendingJobs().length===5,'degree restart')
  assert(db.jobs.length===8&&filter==='硬件'&&$('#begin').innerText.includes('继续投递'),'restart')
  assert(db.jobs[6].memo==='保留旧备注'&&db.jobs[6].log.includes('旧版手动记录')&&db.lastRun==='旧版模拟批次','legacy data')
  click('#begin')
  assert($('#copyDraft').value==='仅供本地验证'&&!$('#copyOpen'),'resume draft')
  click('#skipOne')
  assert(db.jobs[0].state==='结果未知'&&!selectable(db.jobs[0]),'unknown lock')
  const copied=[]
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>copied.push(s)}})
  window.confirm=()=>true
  for(const [i,state] of [[1,'仅默认招呼'],[2,'自行发送']]){
   const draft=$('#copyDraft').value
   click('#copyOpen');await assertTarget(i)
   assert(copied.at(-1)===draft&&db.jobs[i].state==='待核对','copy '+i)
   outcome(i,state)
   assert(!selectable(db.jobs[i])&&db.jobs[i].state===state,'outcome '+i)
  }
  click('#skipOne')
  assert(db.jobs[3].state==='已跳过'&&pendingJobs().length===1,'skip')
  render(5)
  assert(['仅默认招呼','结果未知','自行发送','已有沟通'].every(x=>main.innerText.includes(x)),'history')
  assert(!db.jobs.some(countedSubmission),'false delivery')
  // Exercise the real UI and the desktop message boundary with networking disabled.
  who='测试账号'
  render(6)
  click('#reviewNow')
  const plan=await preview()
  assert(plan.jobs.length===1&&!plan.jobs[0].recruiter&&dlg.innerText.includes('不限定招聘人'),'position-bound approval')
  assert(!window.checkedBatch&&dlg.open,'review must not send')
  const message=dlg.querySelector('textarea')
  message.value='';message.oninput({target:message})
  assert($('#realConfirm').disabled,'empty message')
  message.value='仅用于检查真实入口的数据流';message.oninput({target:message})
  assert(!$('#realConfirm').disabled&&!window.checkedBatch,'edit must not send')
  click('#realConfirm');click('#realConfirm')
  for(let n=0;n<40&&!window.checkedBatch;n++)await new Promise(r=>setTimeout(r,25))
  const request=window.checkedBatch
  assert(request?.batchAction==='send'&&request.token&&request.jobs.length===1&&request.jobs[0].msg===message.value,'native submit boundary')
  const target=request.jobs[0]
  assert(!target.recruiter&&batchLocal(target,'validate')&&!batchLocal({...target,title:'其他岗'},'reserve'),'require approved position')
  assert(batchLocal(target,'reserve')&&batchLocal(target,'撤销占位')&&pendingJobs().length===1,'stop before click restores queue')
  assert(batchLocal(target,'reserve'),'persist lock')
  assert(!batchLocal(target,'reserve')&&pendingJobs().length===0,'duplicate block')
  window.checkedBatch=null;setBatchWorking(false)
  collect([8,9,10,11].map(n=>({...job(n),education:'本科'})))
  addQueue([8,9,10,11])
  batchFinished({jobs:[],notes:[],sending:true,total:4,completed:0,skipped:0,unknown:1,remaining:[8,9,10].map(n=>job(n).link),error:'仅用于测试'})
  assert(dlg.innerText.includes('结果未知 1')&&!batchLocal(target,'已跳过'),'unknown lock')
  click('#reviewRest')
  const rest=await preview()
  assert(rest.jobs.length===3&&rest.jobs.every((t,i)=>t.link===job(8+i).link&&!t.recruiter),'resume only untouched jobs')
 }
 return 'PASS'
}
