function zlPending(){return db.jobs.filter(j=>j.state==='待投递'&&jobSource(j)==='zl').sort((a,b)=>a.queuedAt-b.queuedAt)}
function zlCard(j,i,canPick){
 const pick=canPick?`<label><input type=checkbox data-job="${i}" ${chosen.has(i)?'checked':''} onchange="this.checked?chosen.add(${i}):chosen.delete(${i});summary()"> 选择</label><button class=on onclick="zlAdd([${i}])">加入清单</button>`:''
 const remove=j.state==='待投递'?`<button onclick="result(db.jobs[${i}].link,'待确认')">移出清单</button>`:''
 return pick+remove+`<a href="${esc(jobURL(j))}" target="_blank">智联原岗 ↗</a>`
}
function zlAdd(ids,review=false){
 if(!isZL()||batchWorking)return
 const accepted=[]
 for(const i of ids){
  const j=db.jobs[i]
  if(!j||jobSource(j)!=='zl'||!selectable(j))continue
  j.queuedAt=Date.now()+accepted.length
  j.state='待投递'
  ;(j.log??=[]).push(new Date().toLocaleString()+' 加入智联投递清单')
  accepted.push(j)
 }
 chosen.clear();save();render(6)
 if(review&&accepted.length)zlReview(accepted)
 else showStatus('新增 '+accepted.length+' 家 · 已过滤同公司或状态变化的岗位')
}
function zlApply(){
 if(!chosen.size)selectBatch()
 if(chosen.size)return zlAdd([...chosen],true)
 if(zlPending().length)return render(6)
 modal('暂无匹配岗位','<p>请检查城市、职位关键词、学历和岗位状态。可以手动勾选符合要求的岗位。</p>')
}
function zlQueue(){
 const jobs=zlPending()
 main.innerHTML=`<article><div class=row><h2>智联待投递 · ${jobs.length} 家</h2>
 <button class=push onclick="render(1)">添加岗位</button><button onclick="host('inspect')">返回官网</button></div>
 <p>确认前可以取消勾选。官网要求登录、验证或选择简历时，程序会暂停并等你操作。</p>
 <button class=on id=zlReview ${jobs.length?'':'disabled'} onclick="zlReview()">核对投递名单 →</button>
 <button onclick="render(5)">查看记录</button></article>
 ${jobs.map(j=>`<article><div class=row><b>${esc(j.company)} · ${esc(j.title)}</b>
 <a class=push target="_blank" href="${esc(jobURL(j))}">原岗 ↗</a>
 <button onclick="result(db.jobs[${db.jobs.indexOf(j)}].link,'待确认')">移出</button></div>
 <small>${esc([j.city,j.pay,educationOf(j),blocked(j,true)].filter(Boolean).join(' · '))}</small></article>`).join('')}`
}
function zlLocal(t,stage){
 const j=approvedJob(t)
 if(!isZL()||!j||jobSource(j)!=='zl'||jobURL(j)!==j.link)return false
 if(stage==='release'||stage==='receipt'){
  if(reservedJob!==j||j.state!=='结果未知')return false
  if(stage==='receipt')j.zlReceipt=true
  result(j.link,stage==='receipt'?'已投递':'待投递')
  reservedJob=null
  return true
 }
 if(j.state!=='待投递'||blocked(j,true)||countedSubmission(j))return false
 if(stage==='inspect')return true
 if(stage==='已投递'||stage==='岗位已关闭'){
  if(stage==='已投递')j.zlReceipt=true
  result(j.link,stage);return true
 }
 if(stage!=='reserve'||reservedJob)return false
 result(j.link,'结果未知')
 reservedJob=j
 return JSON.parse(localStorage.getItem('studio')).jobs.some(x=>x.link===j.link&&x.state==='结果未知')
}
function zlValidate(items){
 return items.length>0&&withFirmLocks(()=>items.every(t=>zlLocal(t,'inspect')))
}
function zlRequest(batchAction,jobs,token){
 if(batchWorking||!isZL())return
 if(!zlWho)return modal('先连接智联账号','<p>已登录智联就点「确认账号」绑定当前档案，还没登录就先打开智联官网。选中的岗位会保留。</p><button class=on onclick="dlg.close();host(\'zlConfirm\')">确认账号</button> <button onclick="dlg.close();host(\'zlLogin\')">打开智联官网</button>')
 if(!window.chrome?.webview||!zlValidate(jobs))return showStatus('清单已变化，请从桌面版重新核对')
 setBatchWorking(true)
 try{chrome.webview.postMessage({batchAction,jobs,token,account:zlWho})}
 catch{setBatchWorking(false);showStatus('桌面连接异常，请先核对官网记录')}
}
function zlReview(jobs=zlPending()){
 const list=withFirmLocks(()=>jobs.filter(j=>zlLocal(j,'inspect')).map(({company,title,link})=>({company,title,link})))
 if(!list.length)return modal('没有符合条件的智联岗位','<p>请检查清单中的岗位状态及求职意向。</p>')
 zlRequest('zlReview',list)
}
function zlPrompt(message){
 const btn=$('[data-act=zlResume]')
 btn.style.display=message?'flex':'none'
 btn.disabled=!message
 showStatus(message||'正在重新核对智联页面…')
 $('#zlHint').textContent=message
 $('#zlHint').hidden=!message
}
function zlFinished(r){
 setBatchWorking(false)
 zlPrompt('')
 render(6)
 if(r.send||r.error||!r.token){
  const summary='智联 · 官网显示已投递 '+r.done+' · 跳过 '+r.skipped+' · 结果未知 '+Number(r.unknown)+' · 待投递 '+zlPending().length
  db.zlSummary=[new Date().toLocaleString(),summary,...r.notes,r.error].filter(Boolean).join('\n')
  save();showStatus(summary)
  return modal('智联投递结果',`<p>${esc(summary)}</p><b>${esc(r.error)}</b><pre>${esc(r.notes.join('\n'))}</pre>
   <p>结果未知不会自动重试。请先到官网核对，剩余岗位保留在清单中。</p>
   <button onclick="dlg.close();host('inspect')">查看官网</button> <button onclick="dlg.close();render(5)">投递记录</button>`)
 }
 showStatus('核对智联名单 · 尚未投递')
 modal('智联招聘 · 确认投递',`<p>确认后将逐家点击官网投递按钮，可能直接发送当前账号的默认简历和联系方式。请先核对账号和简历，并遵守平台规则。</p>
 ${r.jobs.map((t,i)=>`<article><label><input type=checkbox class=zlPick checked> ${i+1}. <b>${esc(t.company)} · ${esc(t.title)}</b></label>
 <small>${esc(approvedJob(t)?.city)} · ${esc(approvedJob(t)?.pay)}</small></article>`).join('')}
 <div class=sendFooter><button id=zlConfirm class=on></button> <button onclick="dlg.close()">取消</button></div>`)
 const boxes=[...dlg.querySelectorAll('.zlPick')],btn=$('#zlConfirm')
 function selected(){return r.jobs.filter((_,i)=>boxes[i].checked)}
 function count(){btn.disabled=!selected().length;btn.textContent='确认投递 '+selected().length+' 家'}
 boxes.forEach(box=>box.onchange=count);count()
 btn.onclick=()=>zlRequest('zlSend',selected(),r.token)
}
