function jobSource(j){
 const url=jobURL(j)
 return !url?'':url.startsWith('https://www.zhipin.com/')?'boss':'zl'
}
function sourceLabel(j){return jobSource(j)==='zl'?'智联招聘':'BOSS'}
function currentJobs(){return db.jobs.filter(j=>jobSource(j)===(isZL()?'zl':'boss'))}
function platformBar(){
 return `<div class="row platformBar"><b>招聘平台</b>
 ${[['boss','BOSS 直聘'],['zl','智联招聘']].map(([id,name])=>`<button type="button" aria-pressed="${(id==='zl')===isZL()}" class="${(id==='zl')===isZL()?'on':''}" onclick="choosePlatform('${id}')">${name}</button>`).join('')}
 <small>${isZL()?'登录并确认智联账号后核对投递':'登录并确认 BOSS 账号后可收录'}</small>
 ${isZL()?'<button class=push onclick="manualZL()">手动添加智联岗位</button>':''}</div>`
}
function choosePlatform(id,target=page){
 if(batchWorking)return
 const values=new Map()
 for(const k of ['searchTerm','city','role','kind','exclude','libraryRole']){
  const el=$('#'+k)
  if(el)values.set(k,el.value)
 }
 if(isZL()!==(id==='zl'))pauseDrafts()
 db.platform=id
 scanNote='';chosen.clear();save()
 render(target)
 for(const [k,v] of values)if($('#'+k))$('#'+k).value=v
 if($('#kind'))document.querySelectorAll('.kinds button').forEach(b=>b.classList.toggle('on',b.textContent===$('#kind').value))
 showStatus(platformName()+' · '+(isZL()?'核对名单后批量投递':'确认账号后收录'))
}
function collectPage(rows,source){
 if(!Array.isArray(rows))return rows?.hint||'请在官网打开职位列表'
 const valid=rows.filter(j=>jobSource(j)===source)
 if(!valid.length)return '未识别到有效岗位链接'
 const before=db.jobs.length
 const matched=collect(valid)
 return (source==='zl'?'智联':'BOSS')+' · 读取 '+valid.length+' · 新增 '+(db.jobs.length-before)+' · 匹配 '+matched
}
function manualZL(){
 modal('添加智联岗位',`<p>粘贴智联职位详情链接，填写职位和公司。仅保存到当前本机档案。</p>
 <form id=addZL>
 <label>职位链接<input required type=url name=link style="width:100%" placeholder="https://www.zhaopin.com/jobdetail/…htm"></label>
 <div class=grid><label>职位名称 <input required name=title maxlength=120></label><label>公司 <input required name=company maxlength=160></label>
 <label>城市 <input name=city maxlength=60></label><label>薪资 <input name=pay maxlength=50></label></div>
 <label>职位描述（选填）<textarea name=note maxlength=3000></textarea></label>
 <p id=zlError role=status></p><button class=on>保存到岗位库</button></form>`)
 $('#addZL').onsubmit=e=>{
  e.preventDefault()
  const j=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]))
  if(!j.title||!j.company||jobSource(j)!=='zl'){
   $('#zlError').textContent='请填写公司、职位和有效的智联招聘 HTTPS 职位详情链接。';return
  }
  j.link=jobURL(j)
  const before=db.jobs.length
  collect([j])
  dlg.close();render(1)
  showStatus(db.jobs.length===before?'该岗位已在库中':'已保存到智联岗位库')
 }
}
