const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog')
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
let db=JSON.parse(localStorage.getItem('studio')||'null')||{jobs:[],cv:'',role:'',city:'',kind:'不限',exclude:'',intro:''}
let who='',zlWho='',page=0,chosen=new Set(),filter=''
function save(){localStorage.setItem('studio',JSON.stringify(db))}
function setAvatar(url){
 if(typeof url==='string'&&/^https:\/\//i.test(url.trim())){
  db.avatar=url.trim();save();markPage(page)
  if(page===3&&!isZL()){const av=$('.ucAvatar');if(av)av.innerHTML=avatarMarkup(who?Array.from(who.trim())[0]:'我','boss')}
 }
}
function setZlAvatar(url){
 if(typeof url==='string'&&/^https:\/\//i.test(url.trim())){
  db.zlAvatar=url.trim();save();markPage(page)
  if(page===3&&isZL()){const av=$('.ucAvatar');if(av)av.innerHTML=avatarMarkup(zlWho?Array.from(zlWho.trim())[0]:'我','zl')}
 }
}
function account(name,avatar){db.platform='boss';if(who!==name)pauseDrafts();who=name;if(avatar)setAvatar(avatar);render(0)}
function zlAccount(name,avatar){db.platform='zl';zlWho=name;if(avatar)setZlAvatar(avatar);render(0)}
const words=s=>s.toLowerCase().split(/[,，、\s]+/).filter(Boolean)
const kinds=['实习','校招','社招','兼职','全职未细分','待核实']
function isBroad(){return db.broadMode!==false}
let category=db.lastFilter?.category||(isBroad()||db.kind==='不限'?'全部':db.kind),onlyMatch=!!db.lastFilter?.onlyMatch
filter=db.lastFilter?.filter||''
function categoryOf(j){
 const t=j.title+' '+j.note, title=j.title
 const intern=/实习/.test(title)||/(^|\s)实习(生)?(\s|$)/.test(j.note)||(/\d\s*天\/周/.test(t)&&/\d+\s*个月/.test(t))
 const denied=/不(?:招|收|接受|考虑|支持|提供|要|限于)?实习|非实习|实习.{0,4}勿|仅全职|只招全职|谢绝实习/.test(t)
 if(intern&&(denied||/兼职|全职|正职|社招/.test(title)))return '待核实'
 if(intern)return '实习'
 if(/兼职|钟点工|小时工|临时工/.test(t))return '兼职'
 if(/校招|校园招聘|应届毕业生|应届生|在校\/应届|毕业生专场|20\d\d届/.test(t))return '校招'
 if(/社招|社会招聘|[1-9]\d*[-至]\d+年|[1-9]\d*年以上/.test(t))return '社招'
 if(/全职/.test(t))return '全职未细分'
 return '待核实'
}
const degrees=['全部学历要求（不筛）','学历不限','大专','本科','硕士','博士','未标注','其他学历']
const salaryOptions=['','100-150元/天','150-200元/天','200-300元/天','300元/天以上','3-5K','5-8K','8-12K','12-15K','15-20K','20K以上']
const degreeLevel={'初中':1,'高中以下':1,'中专':2,'中技':2,'中专/中技':2,'高中':2,'大专':3,'专科':3,'本科':4,'硕士':5,'博士':6}
function parseSalaryK(raw){
 const s=String(raw||'').replace(/\s+/g,'').toLowerCase()
 if(!s||/面议/.test(s))return null
 const day=s.match(/(\d+(?:\.\d+)?)(?:[-~至](\d+(?:\.\d+)?))?元\/天/)
 if(day){
  const a=Number(day[1]),b=day[2]?Number(day[2]):(/以上/.test(s)?Infinity:a)
  return {min:a*21.75/1000,max:b===Infinity?Infinity:b*21.75/1000,daily:true,dMin:a,dMax:b}
 }
 const k=s.match(/(\d+(?:\.\d+)?)(?:k)?[-~至](\d+(?:\.\d+)?)k/)
 if(k)return {min:Number(k[1]),max:Number(k[2])}
 const kSingle=s.match(/(\d+(?:\.\d+)?)k(以上|以下)?/)
 if(kSingle){
  const v=Number(kSingle[1])
  return kSingle[2]==='以下'?{min:0,max:v}:kSingle[2]==='以上'?{min:v,max:Infinity}:{min:v,max:v}
 }
 const cn=s.match(/(\d+(?:\.\d+)?)(千|万)?[-~至](\d+(?:\.\d+)?)(千|万)/)
 if(cn){
  const u2=cn[4]==='万'?10:1,u1=cn[2]?(cn[2]==='万'?10:1):u2
  return {min:Number(cn[1])*u1,max:Number(cn[3])*u2}
 }
 const cnSingle=s.match(/(\d+(?:\.\d+)?)(千|万)(以上|以下)?/)
 if(cnSingle){
  const v=Number(cnSingle[1])*(cnSingle[2]==='万'?10:1)
  return cnSingle[3]==='以下'?{min:0,max:v}:cnSingle[3]==='以上'?{min:v,max:Infinity}:{min:v,max:v}
 }
 const yuan=s.match(/(\d{3,6})(?:[-~至](\d{3,6}))?元(?:\/月)?/)
 if(yuan){
  const a=Number(yuan[1])/1000,b=yuan[2]?Number(yuan[2])/1000:(/以上/.test(s)?Infinity:a)
  return {min:a,max:b}
 }
 return null
}
function salaryMatch(j){
 const wanted=String(db.salary||'').trim()
 if(!wanted)return true
 const target=parseSalaryK(wanted)
 if(!target)return true
 const actual=parseSalaryK(j.pay||j.note)
 if(!actual)return isBroad()
 if(target.daily&&actual.daily)return actual.dMax>=target.dMin&&(target.dMax===Infinity||actual.dMin<=target.dMax)
 return actual.max>=target.min&&(target.max===Infinity||actual.min<=target.max)
}
function educationOf(j){
 const old=String(j.note||'').replaceAll(j.title||'','').replaceAll(j.company||'','')
 const raw=j.education||old.match(/(?:^|\s)(?:学历(?:要求)?[：: ]*|要求学历[：: ]*)(不限|大专|专科|本科|硕士|博士|高中|中专|初中)(及以上|以上)?(?=\s|[，。；]|$)/)?.[0]||''
 const value=raw.replace(/\s/g,'').replace(/^(学历要求|要求学历|学历)[:：]?/,'')
 if(value==='不限'&&raw!=='不限')return '学历不限'
 return /^(大专|专科|本科|硕士|博士|中专|初中|高中|中专\/中技|中技|高中以下)(及以上|以上)?$/.test(value)?value:'未标注'
}
function degreeMatch(j){
 const wanted=db.degree,actual=educationOf(j)
 if(!wanted||wanted===degrees[0])return true
 const base=actual.replace(/及?以上$/,'').replace(/^专科$/,'大专')
 if(isBroad()&&degrees.slice(2,6).includes(wanted)){
  if(actual==='学历不限'||actual==='未标注')return true
  const req=degreeLevel[base],mine=degreeLevel[wanted]
  if(req&&mine)return req<=mine
  return true
 }
 if(actual==='学历不限')return wanted==='学历不限'||(db.includeAny&&degrees.slice(2,6).includes(wanted))
 return wanted==='其他学历'?!degrees.includes(base):base===wanted
}
function degreeControl(){
 const d=db.degree||degrees[0],sal=String(db.salary||'')
 const opts=salaryOptions.includes(sal)?salaryOptions:[...salaryOptions,sal]
 return `<div class=row style="margin:14px 0"><label>学历要求　<select id=degree>${degrees.map(x=>'<option '+(d===x?'selected':'')+'>'+x+'</option>').join('')}</select></label><label><input id=includeAny type=checkbox ${db.includeAny?'checked':''}> 包含学历不限</label><label>薪资预期　<select id=salarySelect title="可选项：不选则不做任何薪资筛选">${opts.map(x=>`<option value="${esc(x)}" ${sal===x?'selected':''}>${x?esc(x):'不限（可选）'}</option>`).join('')}</select></label><small>${isBroad()?'海投模式已开启：向下兼容学历（如本科可投大专/不限/未标注，仅排除硕博）。':'仅筛选已收录岗位，按最低学历匹配。本科含本科及以上，未标注单列。'}</small></div>`
}
function bindDegree(){
 const select=$('#degree'),any=$('#includeAny'),sal=$('#salarySelect')
 any.disabled=!degrees.slice(2,6).includes(select.value)
 const applyFilter=()=>{
  any.disabled=!degrees.slice(2,6).includes(select.value)
  db.degree=select.value;db.includeAny=any.checked&&!any.disabled
  if(any.disabled)any.checked=false
  if(sal)db.salary=sal.value.trim()
  chosen.clear();pauseDrafts();save()
  if(page===1)showJobs()
  else if(page===6)queueScreen()
  else{updateStats();if(!$('#begin'))return;$('#begin').previousElementSibling.querySelector('b').textContent='待沟通清单 · '+pendingJobs().length+' 家';$('#begin').textContent=pendingJobs().length?'继续投递 →':'开始投递 →'}
 }
 select.onchange=any.onchange=applyFilter
 if(sal)sal.onchange=applyFilter
}
function visibleJob(j){
 return jobSource(j)===(isZL()?'zl':'boss')&&degreeMatch(j)&&salaryMatch(j)&&(category==='全部'||categoryOf(j)===category)&&(!onlyMatch||match(j)||(selectable(j)||canReselect(j))&&inCity(j.city,j))&&textSearch(j,filter)
}
function mismatch(j,manual=false){
 if(!degreeMatch(j))return '学历要求不匹配'
 if(!salaryMatch(j))return '薪资不符'
 const has=(s,v)=>words(s).some(k=>v.toLowerCase().includes(k))
 if(/已关闭|已下线|停止招聘/.test(j.note))return '已停止招聘'
 if(j.cardContacted||/(?:^|\s)(?:已沟通|继续沟通)(?:\s|$)/.test(j.note||''))return '官网显示已沟通'
 const cat=categoryOf(j)
 if(db.kind!=='不限'){
  if(isBroad()){
   const deniedIntern=/不(?:招|收|接受|考虑|支持|提供|要|限于)?实习|非实习|实习.{0,4}勿|仅全职|只招全职|谢绝实习/.test((j.title||'')+' '+(j.note||''))
   if(db.kind==='实习'&&(deniedIntern||cat==='兼职'))return '明确不招实习或兼职'
   if(db.kind==='校招'&&cat==='兼职')return '兼职岗位'
   if(db.kind==='社招'&&cat==='兼职')return '兼职岗位'
   if(db.kind==='兼职'&&cat!=='兼职')return '不符合意向 · 仅选兼职'
  }else{
   if(cat==='待核实')return '招聘类型不明确'
   if(cat!==db.kind)return '不符合意向 · 仅选'+db.kind
  }
 }
 if(!manual&&!inCity(j.city,j))return '城市不符'
 if(has(db.exclude,j.title+' '+j.company+' '+j.note))return '命中排除词'
 const fit=relevance(db.role,j)
 if(fit.rank===9)return '职位关键词不符'
 if(!manual&&!isBroad()&&fit.rank>=3)return fit.label+' · 可手选'
 return ''
}
function match(j){return !mismatch(j)}
const normalize=t=>t.normalize('NFKC').toLowerCase().replace(/\s/g,'')
let scanNote=''
function updateStats(){
 if(!firmLocks)return withFirmLocks(updateStats)
 const jobs=currentJobs()
 const totals=[jobs.length,jobs.filter(eligible).length,jobs.filter(j=>['仅默认招呼','自行发送','已有沟通','页面显示自定义消息'].includes(contactStatus(j))).length,jobs.filter(countedSubmission).length]
 if($('#zlCount'))$('#zlCount').textContent=jobs.length
 document.querySelectorAll('.stats b').forEach((el,i)=>el.textContent=totals[i])
 const msg=$('#scanNote')
 if(!msg)return
 if(isZL()){
  msg.textContent=!zlWho?'当前档案尚未连接智联账号。请先登录智联官网，再点击「确认账号」绑定本档案。':(scanNote||'已连接智联账号。打开智联搜索列表即可收录，核对名单后批量投递。')
 }else if(!who){
  msg.textContent='当前档案尚未连接 BOSS 账号。请先登录官网，再点击「确认账号」绑定本档案。'
 }else{
  msg.textContent=scanNote||(totals[0]?'当前为本机记录。打开 BOSS 搜索可继续收录。':'已确认账号。点「保存并搜索 BOSS」，等职位列表加载后返回工作台。')
  if(totals[0]&&!totals[1])msg.textContent+=' 暂无可选岗位，请检查城市、关键词、招聘类型及沟通状态。'
 }
 const actions=$('#scanActions')
 if(actions)actions.hidden=isZL()?!!zlWho:!!who
}
function collect(rows){
 if(!Array.isArray(rows)){scanNote=rows?.hint||'未识别到岗位，请检查职位页。';updateStats();return 0}
 let count=0,added=0
 const links=new Map(),roles=new Map()
 const roleKey=j=>JSON.stringify([jobSource(j),normalize(j.company||''),normalize(j.title)])
 function index(j,i){
  const url=jobURL(j),key=roleKey(j)
  if(url&&!links.has(url))links.set(url,i)
  if(!roles.has(key))roles.set(key,i)
 }
 db.jobs.forEach(index)
 for(const rawJob of rows){
  const j=rawJob&&!rawJob.city&&rawJob.cityCode?{...rawJob,city:cityByCode(rawJob.cityCode,jobSource(rawJob))}:rawJob
  if(!jobURL(j)||jobURL(j)!==j.link||!j.title||!j.company)continue
  if(match(j))count++
  const prior=db.jobs[Math.min(links.get(j.link)??Infinity,roles.get(roleKey(j))??Infinity)]
  if(prior){
   if(prior.state==='待沟通'&&(j.cardContacted||/已关闭|已下线|停止招聘/.test(j.note)||/(?:^|\s)(?:已沟通|继续沟通)(?:\s|$)/.test(j.note||''))){
    prior.note=j.note;if(j.cardContacted)prior.cardContacted=true
    result(prior.link,j.cardContacted||/(?:^|\s)(?:已沟通|继续沟通)(?:\s|$)/.test(j.note||'')?'已有沟通':'岗位已关闭')
   }
   if(prior.link!==j.link)continue
   if(prior.company===j.company&&prior.title===j.title&&j.cardRecruiter!==undefined&&j.cardRecruiter!==prior.cardRecruiter){
    prior.cardRecruiter=j.cardRecruiter;added++
   }
   if(j.education&&j.education!==prior.education){prior.education=j.education;added++}
   if(prior.state==='待确认'&&prior.company===j.company&&prior.title===j.title&&((!prior.city&&j.city)||(categoryOf(prior)==='待核实'&&categoryOf(j)!=='待核实')||(/已关闭|停止招聘|已沟通|继续沟通/.test(j.note)&&prior.note!==j.note))){
    prior.city=j.city||prior.city;prior.note=j.note;added++
   }
   continue
  }
  index(j,db.jobs.length)
  db.jobs.push({...j,state:'待确认',time:Date.now(),log:[],memo:''});added++
 }
 scanNote='最近一次读取 '+rows.length+' 条 · 本页匹配 '+count+' 条 · 已按职位链接去重'
 if(added){save();if(page===6&&!dlg.open)isZL()?zlQueue():queueScreen();$('#badge').textContent=currentJobs().length||'';if(page===1&&!dlg.open)showJobs();pumpDrafts()}
 updateStats()
 return count
}
const stages=['待确认','已沟通','已投递','笔试','面试','Offer','已结束']
function result(link,state,recruiter){
 const j=db.jobs.find(x=>x.link===link)
 if(!j)return
 if(state==='待确认'&&!['待投递','待确认','待沟通','已跳过','官网沟通按钮不可用'].includes(j.state))return
 if(recruiter)j.recruiter=recruiter
 j.updatedAt=Date.now()
 if(state==='已投递'&&!j.sentAt)j.markedAt=j.updatedAt
 if(state==='待确认'||state==='已沟通')delete j.markedAt
 if(j.state==='待沟通'&&state!=='待沟通')delete j.queuedAt
 j.state=state;j.log??=[];j.log.push(new Date().toLocaleString()+' '+state)
 chosen.delete(db.jobs.indexOf(j));save();if(page===6&&!batchWorking)isZL()?zlQueue():queueScreen();if(page===5)drawHistory();if(!dlg.open&&page===0)updateStats();else if(!dlg.open&&page<3)render(page)
}
// Index only a synchronous read pass. A later reservation always reads live records.
let firmLocks=null
function withFirmLocks(read){
 if(firmLocks)return read()
 const index=new Map()
 for(const j of db.jobs)if(locked(j)){
  const key=normalize(j.company||'')
  if(!index.has(key))index.set(key,new Set())
  index.get(key).add(j)
 }
 firmLocks=index
 try{return read()}finally{firmLocks=null}
}
function otherLocked(j){
 if(!firmLocks)return db.jobs.some(x=>x!==j&&locked(x)&&sameFirm(x,j))
 const set=firmLocks.get(normalize(j.company))
 return set&&set.size>Number(set.has(j))
}
function blocked(j,manual=false){
 return (!jobURL(j)?'岗位链接无效':'')||mismatch(j,manual)||(!j.company?'缺少公司信息':otherLocked(j)?'同公司已有处理记录':'')
}
function eligible(j){return j.state==='待确认'&&!deliveryKind(j)&&!blocked(j)}
function selectable(j){return j.state==='待确认'&&!deliveryKind(j)&&!blocked(j,true)}
function progressLabel(j){
 if(jobSource(j)==='zl'&&j.state!=='待确认')return j.state
 if(j.state!=='待确认')return contactStatus(j)
 if(selectable(j)&&!inCity(j.city,j))return (j.city?'其他城市':'城市未标明')+' · 可手选'
 return blocked(j)||relevance(db.role,j).label||(j.msg?'草稿已备好 · 未发送':'已收录 · 未发起沟通')
}
function selectBatch(){
 if(!firmLocks)return withFirmLocks(selectBatch)
 chosen.clear()
 const companies=new Map()
 db.jobs.forEach((j,i)=>{
  if(!visibleJob(j)||!eligible(j))return
  const firm=normalize(j.company),rank=relevance(db.role,j).rank
  if(!companies.has(firm)||companies.get(firm).rank>rank)companies.set(firm,{i,rank})
 })
 for(const {i} of companies.values())chosen.add(i)
 if(page!==1||!$('#cards'))return render(1)
 document.querySelectorAll('#cards [data-job]').forEach(box=>box.checked=chosen.has(Number(box.dataset.job)))
 summary()
}
function modal(title,body){dlg.onclose=null;dlg.innerHTML=`<div class=row><h2>${esc(title)}</h2><button class=push onclick="dlg.close()">关闭</button></div>${body}`;if(!dlg.open)dlg.showModal()}
function emptyBatch(){
 const pending=db.jobs.filter(j=>jobSource(j)==='boss'&&j.state==='待确认')
 const queued=pendingJobs().filter(j=>j.state==='待沟通')
 const skipped=db.jobs.filter(j=>['已跳过','官网沟通按钮不可用'].includes(j.state)&&canReselect(j))
 const reasons=new Map()
 for(const j of pending){
  const reason=blocked(j)||'被岗位库的分类或搜索词隐藏'
  reasons.set(reason,(reasons.get(reason)||0)+1)
 }
 const n=pending.filter(eligible).length
 const target=db.kind==='不限'?'全部':db.kind
 const picks=pending.filter(selectable)
 modal(picks.length||queued.length||skipped.length?'没有新的自动加入岗位':'本页没有可选岗位',`<p>意向 · ${esc([db.kind,db.role,db.city].filter(Boolean).join(' / '))}</p>
 <p>已收录 ${db.jobs.length} 个，未处理 ${pending.length} 个，其中 ${n} 个符合自动批选条件${queued.length?'；另有 '+queued.length+' 家已在待沟通清单尚未发送':''}${skipped.length?'；'+skipped.length+' 家之前已跳过未发送':''}。</p>
 ${[...reasons].map(([r,c])=>`<p>${esc(r)} · ${c} 个</p>`).join('')}
 ${n?'<button id=restoreJobs class=on>清除页面筛选，显示可选岗位</button>':''}
 ${queued.length?'<button id=openQueued class=on>去发送清单中未发出的 '+queued.length+' 家 →</button> <button id=releaseQueued>将未发清单退回重选</button>':''}
 ${skipped.length?'<button id=restoreSkipped>恢复已跳过的 '+skipped.length+' 家到可选</button>':''}
 ${!n&&picks.length?'<button class=on id=pickRelated>查看可手选的相关岗位（'+picks.length+'）</button>':''}
 <button onclick="dlg.close();findBoss(true)">搜索${platformName()}</button>
 <button onclick="dlg.close();render(0)">修改求职意向</button>
 <p>仅清除页面筛选不会改变已保存的意向。未确认账号时，请在左下角点击「确认账号」。</p>`)
 if($('#pickRelated'))$('#pickRelated').onclick=()=>{dlg.close();category=target;onlyMatch=false;filter='';chosen.clear();render(1)}
 if(n)$('#restoreJobs').onclick=()=>{dlg.close();filter='';category=target;onlyMatch=true;chosen.clear();render(1)}
 if($('#openQueued'))$('#openQueued').onclick=()=>{dlg.close();openReview(queued)}
 if($('#releaseQueued'))$('#releaseQueued').onclick=()=>{dlg.close();releaseQueue()}
 if($('#restoreSkipped'))$('#restoreSkipped').onclick=()=>{dlg.close();for(const j of skipped){j.state='待确认';j.updatedAt=Date.now()};save();render(1)}
}
function edit(i){
 const j=db.jobs[i]
 modal(j.company,`<b>${esc(j.resumeNote||"")}</b><p>${esc(j.note)}</p><a target="_blank" href="${esc(jobURL(j))}">查看原岗 ↗</a>
 <select id=state>${[...new Set([j.state,...stages.filter(s=>s!=='待确认')])].map(x=>'<option value="'+esc(x)+'">'+esc(x==='待确认'?'未处理':x)+'</option>').join('')}</select>
 <label>岗位职责（可选，优先于职位卡片）<textarea id=jd placeholder="粘贴职位要求，提高话术针对性">${esc(j.jd||'')}</textarea></label>
 <button id=personal class=on>为这个岗位写消息</button><p id=reason></p>
 <p>招呼语</p><textarea id=msg placeholder="输入草稿，或点上方按钮生成">${esc(j.msg||'')}</textarea><button onclick="navigator.clipboard.writeText($('#msg').value).then(()=>this.textContent='已复制').catch(()=>$('#msg').select())">复制话术</button>
 <p>跟进记录</p><textarea id=memo>${esc(j.memo)}</textarea><button id=commit class=on>保存记录</button><pre>${esc((j.log||[]).join('\n'))}</pre>`)
 $('#personal').onclick=()=>previewJob({...j,jd:$('#jd').value},db.intro,$('#personal'),$('#reason'),$('#msg'))
 $('#commit').onclick=()=>{const changed=(j.jd||'')!==$('#jd').value;j.jd=$('#jd').value;j.memo=$('#memo').value;const nextMsg=changed&&j.msg===$('#msg').value?'':$('#msg').value;if(nextMsg.trim())j.msg=nextMsg;else delete j.msg;delete j.autoText;delete j.why;const nextState=$('#state').value;dlg.close();if(nextState!==j.state)result(j.link,nextState);else{j.updatedAt=Date.now();save();if(page===6&&!batchWorking)isZL()?zlQueue():queueScreen();if(page===5)drawHistory();if(!dlg.open&&page===0)updateStats();else if(!dlg.open&&page<3)render(page)};pumpDrafts()}
}
function card(j){
 const i=db.jobs.indexOf(j),canPick=selectable(j),canRedo=!canPick&&canReselect(j)
 const hits=typeof profileSkillHits==='function'?profileSkillHits(j):[]
 const actionHtml=jobSource(j)==='zl'
  ?zlCard(j,i,canPick)
  :canPick
  ?`<button class=on onclick="addQueue([${i}])">加入清单</button><label><input type=checkbox data-job="${i}" ${chosen.has(i)?'checked':''} onchange="this.checked?chosen.add(${i}):chosen.delete(${i});summary()"> 选择</label>`
  :canRedo
   ?`${j.state==='待沟通'?`<button onclick="result(db.jobs[${i}].link,'待确认')">移出清单</button>`:`<button class=on onclick="addQueue([${i}])">重新加入</button>`}<label><input type=checkbox data-job="${i}" ${chosen.has(i)?'checked':''} onchange="this.checked?chosen.add(${i}):chosen.delete(${i});summary()"> ${j.state==='待沟通'?'重选':'重选'}</label>`
   :`<a href="${esc(jobURL(j))}" target="_blank" style="margin-left:auto">查看原岗 ↗</a>`
 return `<article class="t${kinds.indexOf(categoryOf(j))}"><div class=row><i>${sourceLabel(j)} · ${categoryOf(j)}</i><b class="push jobPay">${esc(j.pay)}</b></div><h3>${esc(j.title)}</h3><p>${esc(j.company+' · '+j.city+' · '+educationOf(j))}</p><small style="color:${canPick||canRedo?'var(--ok)':'var(--muted)'}">${esc(progressLabel(j))}${j.state==='待沟通'?' · 未发送，可重选':''}</small>${hits.length?`<span class=skillTag>命中技能 · ${esc(hits.join(' / '))}</span>`:''}${j.resumeNote?`<small style="color:var(--accent-ink)">附件 · ${esc(j.resumeNote)}</small>`:""}<div class=cardFoot><button onclick="edit(${i})">${jobSource(j)==='zl'?'详情 / 记录进度':'详情'}</button>${actionHtml}</div></article>`
}
function updateApplyButton(){
 const button=$('#quickApply')
 if(button)button.textContent=chosen.size?'投递所选 · '+chosen.size+' 岗 →':'投递匹配岗位 →'
}
function summary(){
 updateApplyButton()
 if(!firmLocks)return withFirmLocks(summary)
 const rows=db.jobs.filter(visibleJob)
 if($('#number'))$('#number').textContent='显示 '+rows.length+' / '+currentJobs().length+' 岗'+(' · 可选 '+rows.filter(j=>selectable(j)||canReselect(j)).length+' · 可批选 '+new Set(rows.filter(eligible).map(j=>normalize(j.company))).size+' 家 · 已选 '+chosen.size)
}
function toggleBroadMode(on){
 db.broadMode=!!on
 if(on)category='全部'
 chosen.clear();pauseDrafts();save()
 render(page)
 showStatus(on?'已开启海投宽松模式：自动纳入擦边相关岗、社招/待核实及向下兼容学历':'已切换精准模式：严格按招聘类型、最低学历和核心词筛选')
}
function applyLibraryRole(clear=false){
 const role=clear?'':$('#libraryRole').value.trim()
 pauseDrafts()
 db.role=role
 filter='';chosen.clear();onlyMatch=!!role
 category=(isBroad()||db.kind==='不限')?'全部':db.kind
 render(1)
 showStatus(role?'已切换职位方向 · '+role:'不限专业和职位方向 · 其他条件保留')
}
function pickCategory(k){
 category=k
 if(onlyMatch&&k!=='全部'&&db.kind!=='不限'&&k!==db.kind){
  onlyMatch=false
  if($('#onlyMatchBox'))$('#onlyMatchBox').checked=false
 }
 chosen.clear();showJobs()
}
function clearLibraryFilters(all=false){
 filter='';category='全部';onlyMatch=false;chosen.clear()
 if(all){db.degree=degrees[0];db.includeAny=false;db.salary=''}
 save();render(1)
}
function emptyLibraryCard(){
 const jobs=currentJobs()
 if(!jobs.length)return `<article class=emptyCard><h3>岗位库还是空的</h3><p>先在顶部搜索或点击左侧「职位搜索」打开 ${platformName()} 浏览职位，列表会自动收录到这里。</p><button type=button class=on onclick="findBoss(true)">去 ${platformName()} 搜索职位 ↗</button></article>`
 const reasons=[]
 const byDegree=jobs.filter(degreeMatch)
 if(byDegree.length<jobs.length)reasons.push('学历筛选「'+esc(db.degree)+'」隐藏了 '+(jobs.length-byDegree.length)+' 岗')
 const bySalary=byDegree.filter(salaryMatch)
 if(bySalary.length<byDegree.length)reasons.push('薪资预期「'+esc(db.salary)+'」隐藏了 '+(byDegree.length-bySalary.length)+' 岗')
 const byCat=bySalary.filter(j=>category==='全部'||categoryOf(j)===category)
 if(byCat.length<bySalary.length)reasons.push('分类「'+esc(category)+'」隐藏了 '+(bySalary.length-byCat.length)+' 岗')
 const byMatch=byCat.filter(j=>!onlyMatch||match(j)||(selectable(j)||canReselect(j))&&inCity(j.city,j))
 if(byMatch.length<byCat.length)reasons.push('「仅显示符合意向」（意向：'+esc([db.kind,db.role||'不限方向',db.city||'全国'].join(' / '))+'）隐藏了 '+(byCat.length-byMatch.length)+' 岗')
 const byText=byMatch.filter(j=>textSearch(j,filter))
 if(byText.length<byMatch.length)reasons.push('本地筛选词「'+esc(filter)+'」隐藏了 '+(byMatch.length-byText.length)+' 岗')
 return `<article class=emptyCard>
  <h3>当前筛选下没有匹配岗位（已收录共 ${jobs.length} 岗）</h3>
  ${reasons.length?`<div class=emptyReasons>${reasons.map(r=>`<p>• ${r}</p>`).join('')}</div>`:'<p>请调整筛选条件或查看全部已收录岗位。</p>'}
  <div class=row style="gap:8px;margin-top:12px;flex-wrap:wrap">
   <button type=button class=on onclick="clearLibraryFilters(true)">一键显示全部 ${jobs.length} 岗</button>
   ${onlyMatch?'<button type=button onclick="onlyMatch=false;if($(\'#onlyMatchBox\'))$(\'#onlyMatchBox\').checked=false;showJobs()">取消「仅显示符合意向」</button>':''}
   ${category!=='全部'?'<button type=button onclick="pickCategory(\'全部\')">切换到「全部」分类</button>':''}
   ${filter?'<button type=button onclick="filter=\'\';render(1)">清空本地筛选词</button>':''}
   ${db.degree&&db.degree!==degrees[0]?'<button type=button onclick="db.degree=degrees[0];db.includeAny=false;save();render(1)">改为不限学历</button>':''}
   ${db.salary?'<button type=button onclick="db.salary=\'\';save();render(1)">改为不限薪资</button>':''}
  </div>
 </article>`
}
function showJobs(){
 if(!firmLocks)return withFirmLocks(showJobs)
 const platformJobs=currentJobs()
 db.lastFilter={filter,category,onlyMatch};save()
 $('#groups').innerHTML=['全部',...kinds].map(k=>`<button class="${category===k?'on':''}" onclick="pickCategory('${k}')">${k} ${platformJobs.filter(j=>k==='全部'||categoryOf(j)===k).length}</button>`).join('')
 const list=db.jobs.filter(visibleJob)
 $('#cards').innerHTML=list.length?list.map(j=>({j,score:(eligible(j)?0:selectable(j)?10:canReselect(j)?15:30)+(db.kind!=='不限'&&categoryOf(j)!==db.kind?2:0)+(inCity(j.city,j)?0:10)+relevance(db.role,j).rank-(typeof profileSkillHits==='function'&&profileSkillHits(j).length?1:0)})).sort((a,b)=>a.score-b.score).map(x=>card(x.j)).join(''):emptyLibraryCard()
 summary()
}
let renderedOnce=false
function render(p){
 if(renderedOnce&&p!==page&&typeof pushNav==='function')pushNav(currentNavEntry())
 renderedOnce=true
 page=p
 markPage(p)
 if(p===6)isZL()?zlQueue():queueScreen()
 if(p===5)historyScreen()
 if(p===4)settingsAI()
 if(!p){
 main.innerHTML=`${platformBar()}HERO_MARKUP
 <div class=stats>${[['已收录岗位',db.jobs.length],['符合当前条件',db.jobs.filter(eligible).length],['已沟通',db.jobs.filter(j=>['仅默认招呼','自行发送','已有沟通','页面显示自定义消息'].includes(contactStatus(j))).length],['已标记投递',db.jobs.filter(countedSubmission).length]].map(([t,n])=>`<article>${t}<b>${n}</b></article>`).join('')}</div>
 <div class=homeActionRow>
  ${isZL()?'<article class=homeQueueCard><div><b>智联招聘 · <span id=zlCount></span> 岗</b><br><small>勾选岗位并核对名单后批量投递</small></div><button class="on push" onclick="render(zlPending().length?6:1)">批量投递 →</button></article>':`<article class=homeQueueCard><div><b>待沟通清单 · ${pendingJobs().length} 家</b><br><small>选好岗位，确认后逐家发送</small></div><button class="on push" id=begin onclick="launchQueue()">${pendingJobs().length?'继续投递':'开始投递'} →</button></article>`}
  <div id=scanBar class=row><p id=scanNote role=status></p><span id=scanActions class=row><button type=button class=on onclick="host(isZL()?'zlLogin':'login')">1. 打开并登录</button><button type=button onclick="host(isZL()?'zlConfirm':'confirm')">2. 确认账号</button></span></div>
 </div>
 <div class=homeSplit>
  <article>
   <div class=secHead><div><h2>求职意向配置</h2><small>多个关键词可用逗号或斜杠分隔，留空不限。</small></div></div>
   <div class=grid>${[['role','职位关键词','任意专业或职位，如 前端、财务、嵌入式'],['city','城市','全国 或 北京，上海，深圳'],['exclude','排除词','如 销售，培训']].map(([k,n,h])=>`<label>${n}<input style="width:100%" id=${k} placeholder="${h}" value="${esc(db[k])}"></label>`).join('')}</div>
   ${degreeControl()}
   <div class="row kinds"><select hidden id=kind>${['不限','实习','校招','社招','兼职','全职未细分'].map(v=>`<option ${db.kind===v?'selected':''}>${v}</option>`).join('')}</select>${['不限',...kinds.slice(0,-1)].map(v=>`<button class="${db.kind===v?'on':''}" onclick="$('#kind').value=this.textContent;this.parentElement.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b===this))">${v}</button>`).join('')}<label style="margin-left:auto" title="开启后包含擦边/相关岗、社招/待核实岗及向下兼容学历，大幅增加海投数量"><input type=checkbox ${isBroad()?'checked':''} onchange="toggleBroadMode(this.checked)"> 海投宽松模式（含擦边岗）</label></div>
   <div class=row style="margin-top:14px;gap:8px"><button class=on id=searchNow>保存并搜索 ${platformName()} ↗</button><button id=apply>仅保存条件</button><button onclick="render(3)">用户中心 · 经历与 Agent</button></div>
  </article>
  <article>
   <div class=secHead><div><h3>按意向快捷检索</h3><small>当前类型 · ${esc(db.kind)}${isBroad()&&db.kind==='实习'?' · 海投含全职':''}</small></div></div>
   ${searchLinks(searchChoices(db.role,db.city,db.kind))}${relatedSearchLinks()}
   ${isZL()?'<div class=guide><span><em>01</em>搜索智联</span><span><em>02</em>浏览列表</span><span><em>03</em>确认投递名单</span><span><em>04</em>记录进度</span></div>':'<div class=guide><span><em>01</em>官网授权登录</span><span><em>02</em>左下角确认账号</span><span><em>03</em>浏览并收录职位</span><span><em>04</em>核对名单并发送</span></div>'}
  </article>
 </div>`
 updateStats()
 bindDegree()
 $('#apply').onclick=()=>{pauseDrafts();scanNote='';for(const k of ['role','city','exclude','kind'])db[k]=$('#'+k).value.trim();category=(isBroad()||db.kind==='不限')?'全部':db.kind;filter='';chosen.clear();delete db.lastFilter;save();render(0);$('#apply').textContent='已保存 ✓'}
 $('#searchNow').onclick=()=>{$('#apply').click();findBoss(true)}
 }
 if(p===1){const unsentN=db.jobs.filter(j=>j.state==='待沟通').length;main.innerHTML=`${platformBar()}<article class=filterPanel><div class=filterRow><input id=searchTerm onkeydown="if(event.key===\x27Enter\x27&&!event.isComposing)findBoss()" placeholder="输入专业、技能、岗位或一句话（如：上海 产品实习，不要销售）"><button class=on onclick="findBoss()">搜索${platformName()}</button><a href="${isZL()?'https://www.zhaopin.com/':'https://www.zhipin.com/'}" target="_blank">官网职位分类 ↗</a></div><div class=filterRow><label style="display:flex;align-items:center;gap:8px;flex:1;min-width:260px">职位方向<input id=libraryRole style="flex:1;margin:0" value="${esc(db.role)}" placeholder="任意专业、职位或别称，逗号/斜杠分隔" onkeydown="if(event.key==='Enter'&&!event.isComposing)applyLibraryRole()"></label><button onclick="applyLibraryRole()" id=setRole>应用并保存</button><button id=allRoles onclick="applyLibraryRole(true)">不限专业</button><label style="margin-left:auto" title="开启后包含擦边/相关岗、社招/待核实岗及向下兼容学历，大幅增加海投数量"><input id=broadModeBox type=checkbox ${isBroad()?'checked':''} onchange="toggleBroadMode(this.checked)"> 海投宽松（含擦边）</label><label><input id=onlyMatchBox type=checkbox ${onlyMatch?'checked':''} onchange="onlyMatch=this.checked;chosen.clear();showJobs()"> 仅显示符合意向</label></div><div class=filterRow style="flex-direction:column;align-items:stretch;gap:4px">${relatedSearchLinks()}${degreeControl()}<div id=groups></div></div></article><article class=libToolbar><input placeholder="本地筛选（如 上海 前端 -销售）" value="${esc(filter)}" oninput="filter=this.value;chosen.clear();showJobs()">${isZL()?'<button id=quickApply class=on onclick="zlApply()">投递匹配岗位 →</button><button onclick="selectBatch()">全选匹配</button><button onclick="chosen.clear();render(1)">取消选择</button><button onclick="zlAdd([...chosen])">先存清单</button><button onclick="render(6)">待投递清单</button>':`<button id=quickApply class=on onclick="quickApply()">投递匹配岗位 →</button><button onclick="selectBatch()">全选匹配</button><button onclick="chosen.clear();render(1)">取消选择</button><button onclick="addQueue([...chosen])">先存清单</button>${unsentN?`<button type=button onclick="releaseQueue()">退回未发 (${unsentN})</button>`:''}`}<b id=number></b></article><div id=cards class=grid></div>`;bindDegree();showJobs()}
 if(p===2){boardScreen()}
 if(p===3){userCenterScreen()}
}
let boardQuery='',boardShowEnded=false,boardShowPending=false
function boardStageOf(j){
 if(['已投递','笔试','面试','Offer','已结束'].includes(j.state))return j.state
 if(['已确认自定义消息','自行发送','仅默认招呼','已有沟通','已沟通','平台已沟通，话术待发'].includes(j.state))return '已沟通'
 if(['待核对','结果未知'].includes(j.state)||j.resumeNote==='简历发送待核实')return '待核对'
 return ''
}
function boardScreen(){
 const allTracked=db.jobs.map((j,i)=>({j,i,lane:boardStageOf(j)})).filter(x=>x.lane)
 allTracked.sort((a,b)=>(b.j.updatedAt||0)-(a.j.updatedAt||0)||b.i-a.i)
 const counts=Object.fromEntries(['已沟通','已投递','笔试','面试','Offer','待核对','已结束'].map(k=>[k,allTracked.filter(x=>x.lane===k).length]))
 const activeLanes=['已沟通','已投递','笔试','面试','Offer']
 if(boardShowPending||counts['待核对']>0&&!activeLanes.some(k=>counts[k]>0))activeLanes.unshift('待核对')
 if(boardShowEnded)activeLanes.push('已结束')
 const nextActions={
  '待核对':[['已沟通','标记已沟通'],['已投递','已投递']],
  '已沟通':[['已投递','已投递简历'],['面试','约面试'],['已结束','结束']],
  '已投递':[['笔试','进笔试'],['面试','约面试'],['已结束','结束']],
  '笔试':[['面试','进面试'],['Offer','拿 Offer'],['已结束','结束']],
  '面试':[['Offer','拿 Offer'],['已结束','结束']],
  'Offer':[['已结束','归档']],
  '已结束':[['已沟通','恢复跟进']]
 }
 const filtered=allTracked.filter(x=>textSearch(x.j,boardQuery)||String(x.j.memo||'').toLowerCase().includes(boardQuery.trim().toLowerCase()))
 const renderCard=({j,i,lane})=>`<article class=kbCard draggable="true" data-job-idx="${i}">
  <div class=row style="gap:6px;align-items:center">
   <span class=kbTag>${esc(contactStatus(j))}</span>
   <b class=push style="font-size:12.5px;color:var(--accent)">${esc(j.pay||'')}</b>
  </div>
  <h4>${esc(j.title)}</h4>
  <small class=kbMeta>${sourceLabel(j)} · ${esc(j.company)}${j.city?' · '+esc(j.city):''}</small>
  ${j.memo?`<p class=kbMemo>${esc(j.memo)}</p>`:''}
  <div class=kbBtns>
   ${(nextActions[lane]||[]).map(([target,label],idx)=>`<button type=button class="${idx===0?'on':''}" data-move="${esc(target)}">${label}</button>`).join('')}
  </div>
  <div class="row kbFoot">
   <button type=button data-edit="${i}">详情/备注</button>
   ${jobSource(j)==='boss'?`<button type=button onclick="host('messages')">消息 ↗</button>`:''}
   ${jobURL(j)?`<a href="${esc(jobURL(j))}" target="_blank">原岗 ↗</a>`:''}
  </div>
 </article>`
 main.innerHTML=`
 <article class=kbHeader>
  <div class=row style="flex-wrap:wrap;gap:10px">
   <div><h2 style="margin:0">求职跟进看板</h2><small>只展示已沟通和跟进中的岗位（不混入未投递的收录池），支持一键推进阶段或拖拽换列。</small></div>
   <div class="row push" style="gap:8px;flex-wrap:wrap">
    <button type=button onclick="host(isZL()?'zlMessages':'messages')">${isZL()?'打开智联投递进度 ↗':'打开 BOSS 消息 ↗'}</button>
    <button type=button onclick="render(6)">${isZL()?'智联待投递':'待沟通清单'}</button>
   </div>
  </div>
  <div class=kbFunnel>
   ${['已沟通','已投递','笔试','面试','Offer'].map(k=>`<div><span>${k}</span><b>${counts[k]}</b></div>`).join('')}
  </div>
  <div class=row style="margin-top:12px;gap:10px;flex-wrap:wrap">
   <input id=boardSearch value="${esc(boardQuery)}" placeholder="筛选公司、职位、城市或备注" style="flex:1;min-width:200px">
   <label><input id=togglePending type=checkbox ${boardShowPending?'checked':''}> 显示待核对/未知 (${counts['待核对']})</label>
   <label><input id=toggleEnded type=checkbox ${boardShowEnded?'checked':''}> 显示已结束 (${counts['已结束']})</label>
  </div>
 </article>
 ${!allTracked.length?'<article style="text-align:center;padding:34px"><h3 style="margin-top:0">还没有进入跟进的岗位</h3><p>在「岗位库」或「待沟通清单」发起沟通后，已联系的公司会自动出现在这里，方便跟踪简历投递、笔试、面试和 Offer。</p><button type=button class=on onclick="render(1)">去岗位库选岗</button></article>':
 `<div class=board>${activeLanes.map(lane=>{
  const items=filtered.filter(x=>x.lane===lane)
  return `<div class=lane data-lane="${esc(lane)}"><b><span>${lane}</span><em>${items.length}</em></b><div class=laneBody>${items.map(renderCard).join('')||'<div class=laneEmpty>拖拽卡片到此处，或在卡片上点推进</div>'}</div></div>`
 }).join('')}</div>`}`
 $('#boardSearch').oninput=e=>{const pos=e.target.selectionStart;boardQuery=e.target.value;boardScreen();const s=$('#boardSearch');if(s){s.focus();s.setSelectionRange?.(pos,pos)}}
 $('#togglePending').onchange=e=>{boardShowPending=e.target.checked;boardScreen()}
 $('#toggleEnded').onchange=e=>{boardShowEnded=e.target.checked;boardScreen()}
 main.querySelectorAll('.kbCard').forEach(el=>{
  const i=Number(el.dataset.jobIdx),j=db.jobs[i]
  if(!j)return
  el.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>result(j.link,b.dataset.move))
  el.querySelector('[data-edit]').onclick=()=>edit(i)
  el.ondragstart=e=>{e.dataTransfer?.setData('text/plain',String(i));el.classList.add('dragging')}
  el.ondragend=()=>el.classList.remove('dragging')
 })
 main.querySelectorAll('.lane').forEach(laneEl=>{
  const target=laneEl.dataset.lane
  if(!['已沟通','已投递','笔试','面试','Offer','已结束'].includes(target))return
  laneEl.ondragover=e=>{e.preventDefault();laneEl.classList.add('dropOver')}
  laneEl.ondragleave=()=>laneEl.classList.remove('dropOver')
  laneEl.ondrop=e=>{
   e.preventDefault();laneEl.classList.remove('dropOver')
   const idx=Number(e.dataTransfer?.getData('text/plain'))
   const j=db.jobs[idx]
   if(j&&boardStageOf(j)!==target)result(j.link,target)
  }
 })
}
let userTab='profile',editingExpId=null
function userCenterScreen(tab=userTab){
 userTab=tab
 ensureUserData()
 const enabled=enabledExperiences(),allExp=db.experiences
 const p=db.profile||{}
 const hasProfile=Object.keys(profileObject()).length>0
 const hasAI=Boolean(config?.endpoint&&config?.model)
 const queued=pendingJobs().filter(j=>j.state==='待沟通')
 const contacted=db.jobs.filter(j=>['仅默认招呼','自行发送','已有沟通','页面显示自定义消息'].includes(contactStatus(j))).length
 const drafted=db.jobs.filter(j=>j.msg&&j.msg.trim()).length
 const missingDrafts=queued.filter(j=>!j.msg||!j.msg.trim()).length
 const activeWho=isZL()?zlWho:who
 main.innerHTML=`
 <article class=ucHero>
  <div class=ucHead>
   <div class=ucIdent>
    <div class="ucAvatar${activeWho?' on':''}">${avatarMarkup(activeWho?Array.from(activeWho.trim())[0]:'我',isZL()?'zl':'boss')}</div>
    <div>
     <div class=row style="gap:8px"><h2>${esc(activeWho||'本机用户档案')}</h2><span class="ucPill${activeWho?' ok':''}">${isZL()?(zlWho?'智联已绑定':'未连接智联'):(who?'BOSS 已绑定':'未连接 BOSS')}</span></div>
     <small>意向：${esc(db.kind)} · ${esc(db.role||'不限方向')} · ${esc(db.city||'全国')}${db.salary?' · 期望 '+esc(db.salary):''}</small>
    </div>
   </div>
   <div class=row style="gap:8px;flex-wrap:wrap">
    <button type=button id=pageBackBtn onclick="goPrevPage()" ${navHistory.length?'':'hidden'}>${navHistory.length?'← 返回'+esc(navHistory.at(-1).label):'← 返回上一页'}</button>
    ${activeWho?'':(isZL()?'<button type=button class=on onclick="host(\'zlLogin\')">登录智联</button><button type=button onclick="host(\'zlConfirm\')">确认账号</button>':'<button type=button class=on onclick="host(\'login\')">登录 BOSS</button><button type=button onclick="host(\'confirm\')">确认账号</button>')}
    <button type=button onclick="host('switch')">切换档案</button>
    <button type=button id=ucBackup>导出备份</button>
   </div>
  </div>
  <div class=ucStats>
   <div><span>已收录岗位</span><b>${currentJobs().length}</b></div>
   <div><span>${isZL()?'智联待投递':'待沟通清单'}</span><b>${isZL()?zlPending().length:queued.length}</b></div>
   <div><span>已沟通</span><b>${contacted}</b></div>
   <div><span>已备话术</span><b>${drafted}</b></div>
   <div><span>启用经历</span><b>${enabled.length}<small>/${allExp.length}</small></b></div>
   <div class="ucStatClick${hasAI?' ok':' warn'}" onclick="render(4)" title="点击配置 AI 模型"><span>AI 模型</span><b>${esc(hasAI?config.model:'未配置 →')}</b></div>
  </div>
  <div class=ucReady>
   <span>Agent 就绪度：</span>
   <button type=button class="readyChip${hasProfile?' ok':''}" data-go="profile">${hasProfile?'✓':'○'} 基础画像</button>
   <button type=button class="readyChip${enabled.length?' ok':''}" data-go="profile">${enabled.length?'✓':'○'} 个人经历（${enabled.length} 条）</button>
   <button type=button class="readyChip${hasAI?' ok':''}" onclick="render(4)">${hasAI?'✓':'○'} AI 模型${hasAI?'已就绪':'待配置'}</button>
  </div>
 </article>
 <div class=ucTabs role=tablist>
  <button type=button role=tab data-utab=profile class="${userTab==='profile'?'on':''}">个人档案与经历</button>
  <button type=button role=tab data-utab=agent class="${userTab==='agent'?'on':''}">话术 Agent</button>
  <button type=button role=tab data-utab=batch class="${userTab==='batch'?'on':''}">批量生成话术${missingDrafts?' ('+missingDrafts+' 待写)':''}</button>
  <button type=button role=tab data-utab=appearance class="${userTab==='appearance'?'on':''}">外观与配色</button>
 </div>
 <div id=ucTabProfile ${userTab==='profile'?'':'hidden'}>
  <article>
   <div class=row><div><h3>基础求职画像</h3><small>Agent 写话术时会客观引用已填写的信息；留空项不会编造。</small></div><small id=pfSaved class=push></small></div>
   <div class=ucProfileGrid>
    <label>身份 / 年级学历<input id=pfIdentity value="${esc(p.identity||'')}" placeholder="如：2026届本科在读 / 研二 / 3年工作经验"></label>
    <label>学校与专业<input id=pfSchool value="${esc(p.school||'')}" placeholder="如：某大学 · 计算机 / 金融 / 电子信息"></label>
    <label>到岗时间与时长<input id=pfAvail value="${esc(p.availability||'')}" placeholder="如：尽快到岗，可实习4个月，每周5天"></label>
    <label>核心技能标签<input id=pfSkills value="${esc(p.skills||'')}" placeholder="逗号分隔，如：Python, SQL, React, STM32, Figma"></label>
   </div>
   <label style="display:block;margin-top:10px">一句话个人亮点（可选）<input id=pfAdv style="width:100%" value="${esc(p.advantage||'')}" placeholder="如：有 2 段完整项目落地经历，能快速上手团队业务"></label>
  </article>
  <article>
   <div class=row style="flex-wrap:wrap;gap:8px">
    <div><h3>个人经历库（Agent 事实依据）</h3><small>每条写清亲手做的事和结果，勾选启用后自动供给 Agent 匹配不同岗位。</small></div>
    <div class="row push" style="gap:8px;flex-wrap:wrap">
     <button type=button class=on id=addExp>＋ 新增经历</button>
     <label class=fileBtn>导入简历<input id=cvFile type=file accept=".pdf,.docx,.txt" hidden></label>
     <button type=button id=pickCards>本地提取</button>
     <button type=button id=aiParseCV>AI 拆解简历</button>
    </div>
   </div>
   <p id=progress role=status class=muted style="margin:8px 0 0"></p>
   <div id=expForm class=expForm hidden>
    <div class=ucProfileGrid>
     <label>经历类型<select id=expType><option>项目</option><option>实习</option><option>竞赛</option><option>科研</option><option>其他</option></select></label>
     <label>标题<input id=expTitle maxlength=40 placeholder="如：电商数据分析看板 / 智能控制板设计"></label>
     <label style="grid-column:1/-1">关键技术 / 关键词（用于岗位匹配）<input id=expTags maxlength=80 placeholder="逗号分隔，如：Python, SQL, PowerBI 或 STM32, PCB"></label>
    </div>
    <label style="display:block;margin-top:8px">亲手做的事与量化成果<textarea id=expDetail maxlength=260 placeholder="写清你独立负责或参与的核心模块、用到的工具和可验证结果"></textarea></label>
    <div class=row style="margin-top:10px;gap:8px"><button type=button class=on id=saveExp>保存这条经历</button><button type=button id=cancelExp>取消</button></div>
   </div>
   <div id=expList class=expList></div>
   <details class=rawMaterial>
    <summary>原始简历文本与纯文本素材（高级 / 兼容导出）</summary>
    <p class=muted>上传的 PDF / DOCX / TXT 文本会解析在下方，可手动删去隐私信息后再点击上方「本地提取」或「AI 拆解简历」。</p>
    <textarea id=cv style="height:170px">${esc(db.cv||'')}</textarea>
    <div class=row style="margin:8px 0;gap:8px"><button type=button id=pick>提取到下方纯文本</button><button type=button id=saveCV class=on>保存纯文本</button><button type=button id=backup>导出本地记录</button></div>
    <label>同步给 Agent 的纯文本经历列表<textarea id=intro style="height:120px">${esc(db.intro||'')}</textarea></label>
   </details>
  </article>
 </div>
 <div id=ucTabAgent ${userTab==='agent'?'':'hidden'}></div>
 <div id=ucTabBatch ${userTab==='batch'?'':'hidden'}>
  <article>
   <div class=row style="flex-wrap:wrap;gap:10px">
    <div><h3>一键为待沟通清单生成专属话术</h3><small>按你的个人画像、启用经历和当前全局 Agent 风格，为待沟通岗位逐家匹配最合适的经历并生成不重复的话术。</small></div>
    <div class="row push" style="gap:8px">
     <button type=button class=on id=batchGenBtn>一键生成待沟通话术</button>
     <button type=button onclick="choosePlatform('boss',6)">去待沟通清单 →</button>
    </div>
   </div>
   <p class=muted style="margin:8px 0 0;font-size:12.5px">当前全局风格：<b id=batchTonePreview>${esc(tone())}</b></p>
   <div class=row style="margin-top:12px;gap:14px;flex-wrap:wrap">
    <label><input id=batchOverwrite type=checkbox> 覆盖已有话术（重新全部生成）</label>
    <small id=batchGenStatus role=status>当前待沟通 ${queued.length} 家，其中 ${missingDrafts} 家尚未生成定制话术。</small>
   </div>
   <div id=batchGenList class=batchGenList></div>
  </article>
  <article>
   <div class=row><h3>后台持续自动写消息</h3><i class=push id=autoState></i></div>
   <p>开启后，每次浏览收录新岗位，自动为符合当前意向的岗位生成草稿（每次最多 5 条）。仅保存本机草稿，不自动发送。</p>
   <div class=row><button class=on id=toggleAI></button><button onclick="render(1)">查看岗位库</button></div>
   <p id=autoInfo></p><div id=autoPreview></div>
  </article>
 </div>
 <div id=ucTabAppearance ${userTab==='appearance'?'':'hidden'}>
  <article>
   <div class=row style="flex-wrap:wrap;gap:10px">
    <div><h3>主题配色预设</h3><small>点击立即生效并保存到本机，Windows 顶部标题栏会同步变色。</small></div>
    <button type=button class=push id=resetThemeBtn>恢复默认青绿</button>
   </div>
   <div id=themePresetList class=themePresets></div>
   <h3 style="margin-top:18px">自定义颜色与顶部栏</h3>
   <div class=colorPickGrid>
    <label class=colorField><span>主强调色（按钮/选中）</span><input id=thAccent type=color></label>
    <label class=colorField><span>侧边栏背景色</span><input id=thRail type=color></label>
    <label class=colorField><span>顶部标题栏颜色</span><input id=thTitlebar type=color></label>
    <label class=colorField><span>页面画布背景</span><input id=thBg type=color></label>
    <label class=colorField><span>卡片表面颜色</span><input id=thSurface type=color></label>
   </div>
   <div class=row style="margin-top:12px;gap:10px;flex-wrap:wrap">
    <label style="flex:1;min-width:220px">窗口顶部标题文字<input id=thTitle maxlength=40 style="width:100%" placeholder="拾岗"></label>
    <button type=button id=syncTitlebarBtn style="align-self:flex-end">标题栏跟随侧边栏</button>
   </div>
   <small id=themeSaved role=status style="display:block;margin-top:8px">所有修改自动保存并实时预览。</small>
  </article>
 </div>`
 const setTab=t=>{
  if(t!==userTab&&typeof pushNav==='function')pushNav(currentNavEntry())
  userTab=t
  main.querySelectorAll('.ucTabs button').forEach(b=>b.classList.toggle('on',b.dataset.utab===t))
  $('#ucTabProfile').hidden=t!=='profile'
  $('#ucTabAgent').hidden=t!=='agent'
  $('#ucTabBatch').hidden=t!=='batch'
  $('#ucTabAppearance').hidden=t!=='appearance'
  markPage(3)
  if(t==='agent'&&typeof refreshCoachContext==='function')refreshCoachContext()
  if(t==='batch'){if($('#batchTonePreview'))$('#batchTonePreview').textContent=tone();drawBatchGenList()}
  if(t==='appearance')drawAppearance()
 }
 function drawAppearance(){
  const cur=loadTheme()
  const list=$('#themePresetList')
  if(!list)return
  list.innerHTML=themePresets.map(p=>`<button type=button class="themePreset${cur.id===p.id?' on':''}" data-preset="${esc(p.id)}">
   <div class=themeSwatches><i style="background:${p.rail}"></i><i style="background:${p.accent}"></i><i style="background:${p.bg}"></i></div>
   <b>${esc(p.name)}</b>
  </button>`).join('')
  $('#thAccent').value=cur.accent
  $('#thRail').value=cur.rail
  $('#thTitlebar').value=cur.titlebar||cur.rail
  $('#thBg').value=cur.bg
  $('#thSurface').value=cur.surface
  $('#thTitle').value=cur.title||'拾岗'
  list.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{
   const p=themePresets.find(x=>x.id===b.dataset.preset)
   if(!p)return
   applyTheme({...p,title:$('#thTitle').value.trim()||'拾岗'},true)
   drawAppearance()
   $('#themeSaved').textContent='已切换主题：'+p.name+' ✓'
  })
  const pushCustom=()=>{
   applyTheme({id:'custom',accent:$('#thAccent').value,rail:$('#thRail').value,titlebar:$('#thTitlebar').value,bg:$('#thBg').value,surface:$('#thSurface').value,title:$('#thTitle').value.trim()||'拾岗'},true)
   list.querySelectorAll('.themePreset').forEach(x=>x.classList.remove('on'))
   $('#themeSaved').textContent='已保存自定义配色 ✓'
  }
  for(const id of ['thAccent','thRail','thTitlebar','thBg','thSurface','thTitle'])$('#'+id).oninput=pushCustom
  $('#syncTitlebarBtn').onclick=()=>{$('#thTitlebar').value=$('#thRail').value;pushCustom()}
  $('#resetThemeBtn').onclick=()=>{resetTheme();drawAppearance();$('#themeSaved').textContent='已恢复默认青绿配色 ✓'}
 }
 drawAppearance()
 main.querySelectorAll('.ucTabs button').forEach(b=>b.onclick=()=>setTab(b.dataset.utab))
 main.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>setTab(b.dataset.go))
 $('#ucBackup').onclick=$('#backup').onclick=()=>download('拾岗记录.json',JSON.stringify(db))
 const saveProfile=()=>{
  db.profile={
   identity:$('#pfIdentity').value.trim(),
   school:$('#pfSchool').value.trim(),
   availability:$('#pfAvail').value.trim(),
   skills:$('#pfSkills').value.trim(),
   advantage:$('#pfAdv').value.trim()
  }
  save();$('#pfSaved').textContent='已自动保存 ✓'
  const ok=Object.keys(profileObject()).length>0
  const chip=main.querySelector('.ucReady .readyChip')
  if(chip){chip.classList.toggle('ok',ok);chip.textContent=(ok?'✓':'○')+' 基础画像'}
  if(typeof refreshCoachContext==='function')refreshCoachContext()
 }
 for(const id of ['pfIdentity','pfSchool','pfAvail','pfSkills','pfAdv'])$('#'+id).oninput=saveProfile
 function openExpForm(item=null){
  editingExpId=item?item.id:null
  $('#expType').value=item?.type||'项目'
  $('#expTitle').value=item?.title||''
  $('#expTags').value=item?.tags||''
  $('#expDetail').value=item?.detail||''
  $('#expForm').hidden=false
  $('#expTitle').focus()
 }
 function drawExperiences(){
  const list=$('#expList')
  if(!db.experiences.length){
   list.innerHTML='<div class=expEmpty>还没有添加个人经历。点击上方「＋ 新增经历」，或「导入简历」自动提取，Agent 就能据此写出有针对性的打招呼话术。</div>'
   return
  }
  list.innerHTML=db.experiences.map(e=>`<div class="expCard${e.enabled===false?' off':''}" data-exp="${esc(e.id)}">
   <div class=expHead>
    <label class=expCheck><input type=checkbox ${e.enabled!==false?'checked':''}><span class=expType>${esc(e.type||'项目')}</span><b>${esc(e.title||'未命名经历')}</b></label>
    <div class=expOps><button type=button data-op=edit>编辑</button><button type=button data-op=del>删除</button></div>
   </div>
   ${e.tags?`<div class=expTags>${e.tags.split(/[,，、\s]+/).filter(Boolean).map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}
   <p>${esc(e.detail||'')}</p>
  </div>`).join('')
  list.querySelectorAll('.expCard').forEach(card=>{
   const id=card.dataset.exp,item=db.experiences.find(x=>x.id===id)
   if(!item)return
   card.querySelector('input[type=checkbox]').onchange=e=>{item.enabled=e.target.checked;syncIntroFromExperiences();drawExperiences();if(typeof refreshCoachContext==='function')refreshCoachContext()}
   card.querySelector('[data-op=edit]').onclick=()=>openExpForm(item)
   card.querySelector('[data-op=del]').onclick=()=>{db.experiences=db.experiences.filter(x=>x.id!==id);syncIntroFromExperiences();drawExperiences();if(typeof refreshCoachContext==='function')refreshCoachContext()}
  })
 }
 $('#addExp').onclick=()=>openExpForm()
 $('#cancelExp').onclick=()=>{$('#expForm').hidden=true;editingExpId=null}
 $('#saveExp').onclick=()=>{
  const detail=$('#expDetail').value.trim(),title=$('#expTitle').value.trim()
  if(!title&&!detail)return alert('请至少填写经历标题或具体内容')
  const record={id:editingExpId||'exp-'+Date.now(),type:$('#expType').value,title:title||detail.slice(0,22),tags:$('#expTags').value.trim(),detail:detail||title,enabled:true}
  if(editingExpId){
   const idx=db.experiences.findIndex(x=>x.id===editingExpId)
   if(idx>=0){record.enabled=db.experiences[idx].enabled!==false;db.experiences[idx]=record}
   else db.experiences.push(record)
  }else db.experiences.push(record)
  $('#expForm').hidden=true;editingExpId=null
  syncIntroFromExperiences();drawExperiences();userCenterScreen('profile')
 }
 $('#cvFile').onchange=async e=>{
  const f=e.target.files?.[0];if(!f)return
  await readCV(f)
  db.cv=$('#cv').value;save()
  if($('#cv').value.trim())$('#progress').textContent+=' · 可直接点上方「本地提取」或「AI 拆解简历」生成经历卡片'
 }
 $('#pickCards').onclick=()=>{
  const raw=$('#cv').value.trim()
  if(!raw)return $('#progress').textContent='请先导入简历，或在下方「原始简历文本」中粘贴内容'
  const items=extractLocalExperiences(raw)
  if(!items.length)return $('#progress').textContent='未提取到有效经历句，请手动点「＋ 新增经历」添加'
  db.cv=raw
  const existing=new Set(db.experiences.map(x=>normalize(x.detail||x.title)))
  let added=0
  for(const item of items)if(!existing.has(normalize(item.detail))){db.experiences.push(item);added++}
  syncIntroFromExperiences();userCenterScreen('profile')
  $('#progress').textContent=added?'已从简历提取 '+added+' 条新经历，请检查并去掉隐私信息。':'简历中的经历已全部在列表中。'
 }
 $('#aiParseCV').onclick=async e=>{
  const btn=e.currentTarget,raw=$('#cv').value.trim()
  if(!raw)return $('#progress').textContent='请先导入简历，或在下方「原始简历文本」中粘贴内容'
  btn.disabled=true;$('#progress').textContent='正在用 AI 结构化拆解简历…'
  try{
   const parsed=await extractExperiencesWithAI(raw)
   db.cv=raw
   for(const k of ['identity','school','availability','skills','advantage'])if(!db.profile[k]&&parsed.profile[k])db.profile[k]=String(parsed.profile[k]).trim()
   const existing=new Set(db.experiences.map(x=>normalize(x.detail||x.title)))
   let added=0
   for(const item of parsed.experiences)if(!existing.has(normalize(item.detail))){db.experiences.push(item);added++}
   syncIntroFromExperiences();userCenterScreen('profile')
   $('#progress').textContent='AI 已提取 '+added+' 条经历并补全基础画像，请核对真实性。'
  }catch(err){$('#progress').textContent=err.message}finally{btn.disabled=false}
 }
 $('#pick').onclick=()=>{$('#intro').value=$('#cv').value.split(/[\n。]/).map(s=>s.trim()).filter(s=>s.length>10&&s.length<95&&!/@|\d{7}|https?:/.test(s)).slice(0,8).join('\n')}
 $('#saveCV').onclick=()=>{
  const lines=$('#intro').value.split(/\n/).map(s=>s.trim()).filter(Boolean)
  db.experiences=lines.map((detail,i)=>({id:'exp-'+Date.now()+'-'+i,type:'项目',title:detail.replace(/[，。；：].*$/,'').slice(0,22),tags:'',detail,enabled:true}))
  saveMaterial();userCenterScreen('profile');$('#saveCV').textContent='已保存 ✓'
 }
 function drawBatchGenList(){
  const list=$('#batchGenList')
  if(!list)return
  const items=pendingJobs().filter(j=>j.state==='待沟通')
  if(!items.length){
   list.innerHTML='<div class=expEmpty>待沟通清单为空。请先到「岗位库」勾选目标岗位并加入清单。</div>'
   return
  }
  list.innerHTML=items.map((j,idx)=>`<div class=batchGenCard data-idx="${idx}">
   <div class=row><b>${esc(j.company)} · ${esc(j.title)}</b><small>${esc(j.city)} · ${esc(categoryOf(j))}</small><button type=button class="push rewriteOne">单独重写</button></div>
   <small class=muted>${esc(j.why?'选用经历：'+j.why:j.msg?'已保存定制话术':'尚未定制（发送时将用默认通用模板）')}</small>
   <textarea maxlength=500 placeholder="点击上方「一键生成待沟通话术」或直接手写">${esc(j.msg||'')}</textarea>
  </div>`).join('')
  list.querySelectorAll('.batchGenCard').forEach((el,idx)=>{
   const j=items[idx],ta=el.querySelector('textarea')
   ta.oninput=()=>{j.msg=ta.value;delete j.autoText;save()}
   el.querySelector('.rewriteOne').onclick=async e=>{
    const b=e.currentTarget;b.disabled=true;$('#batchGenStatus').textContent='正在为 '+j.company+' 重写话术…'
    try{
     const [d]=await writeMessages([inputs(j,0)],undefined)
     saveDraft(j,d);save();drawBatchGenList();$('#batchGenStatus').textContent='已更新 '+j.company+' 的话术 ✓'
    }catch(err){$('#batchGenStatus').textContent=err.message}finally{b.disabled=false}
   }
  })
 }
 $('#batchGenBtn').onclick=async e=>{
  const btn=e.currentTarget,overwrite=$('#batchOverwrite').checked,curTone=tone()
  const targets=pendingJobs().filter(j=>j.state==='待沟通'&&(overwrite||!j.msg||!j.msg.trim()||(j.autoText&&j.autoText===j.msg&&j.draftStyle&&j.draftStyle!==curTone)))
  if(!targets.length)return $('#batchGenStatus').textContent='待沟通清单里的岗位都已有话术；如需重写请勾选「覆盖已有话术」。'
  btn.disabled=true
  try{
   const items=targets.map((j,i)=>inputs(j,i))
   let done=0
   await writeMessages(items,undefined,false,{
    status:s=>{$('#batchGenStatus').textContent=s},
    accept:(id,d)=>{saveDraft(targets[id],d);save();done++;$('#batchGenStatus').textContent='已完成 '+done+' / '+targets.length+' 家';drawBatchGenList()}
   })
   $('#batchGenStatus').textContent='全部完成：已为 '+done+' 家待沟通岗位生成专属话术，可直接去确认发送。'
   drawBatchGenList()
  }catch(err){$('#batchGenStatus').textContent=err.message}finally{btn.disabled=false}
 }
 drawExperiences();drawBatchGenList()
 $('#toggleAI').onclick=toggleDrafts;drawDrafts();setupCoach('#ucTabAgent')
}
