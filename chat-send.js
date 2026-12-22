(job,phase,attempt)=>{
 const text=x=>(x.innerText||'').trim()
 const clean=v=>String(v||'').replace(/\s+/g,'').replace(/…/g,'...')
 const visible=(root,selector)=>[...root.querySelectorAll(selector)].filter(x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden')
 const center=location.origin==='https://www.zhipin.com'&&location.pathname.replace(/\/$/,'')==='/web/geek/chat'
 if(!center&&location.origin+location.pathname!==job.link)return '页面已跳转，需核对官网'
 const alertSkip='.job-sec-text,.job-description,.recommend-job,.job-list,.friend-list,.contact-list,.user-list,.chat-user,.chat-message-item,.message-item,textarea,[contenteditable],footer,.footer'
 const body=(()=>{
  const out=[]
  for(const el of [document.body,...document.querySelectorAll('body *')]){
   if(!el||el.matches('script,style,noscript,template')||!el.getClientRects().length||el.closest(alertSkip))continue
   for(const n of el.childNodes)if(n.nodeType===3){const s=n.nodeValue.trim();if(s)out.push(s)}
  }
  return out.join('\n')
 })()
 if(/安全验证|请完成验证|操作频繁|沟通上限|登录\/注册|操作失败|无法沟通|发送失败|职位已关闭|已达今日/.test(body))return '官网提示异常，已停止'
 const msg=job.msg?.trim()
 if(!msg||!job.title||!job.company||!attempt)return '缺少岗位或消息'
 const greeting=clean('Boss您好，我想进一步了解'+job.title+'这个岗位。')
 const rows=box=>visible(box,'li,.message-item,.chat-message-item').filter(x=>!x.closest('.friend-list,.contact-list,.recommend-job')&&!x.querySelector('li'))
 const statusRe=/^(?:昨天|前天|\d{1,2}月\d{1,2}日|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}:\d{2})*(?:已发送|送达|已读|未读)$/
 const confirmed=(row,value)=>{
  const raw=clean(text(row)),v=clean(value)
  if(!v||!raw.includes(v)||row.querySelector('.failed,.send-fail,.sending'))return false
  if(raw.endsWith(v))return statusRe.test(raw.slice(0,-v.length))
  if(raw.startsWith(v))return statusRe.test(raw.slice(v.length))
  return false
 }
 const isGreetingRow=row=>{
  if(confirmed(row,greeting))return true
  if(row.querySelector('.failed,.send-fail,.sending'))return false
  const raw=clean(text(row)),title=clean(job.title)
  if(Boolean(title)&&raw.includes(title)&&/(?:已发送|送达|已读|未读)/.test(raw)&&/(?:Boss)?(?:您好|你好).{0,20}(?:进一步了解|想了解|我对|看到您在招)/.test(raw)&&raw.length<=title.length+80)return true
  return center&&/^(?:昨天|前天|\d{1,2}月\d{1,2}日|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}:\d{2})*(?:已发送|送达|已读|未读)/.test(raw)&&raw.length>=6&&raw.length<=220
 }
 const hasGreeting=box=>rows(box).some(isGreetingRow)
 // Handle BOSS intermediate confirmation modal ("已向BOSS发送消息" -> [留在此页] [继续沟通]) regardless of dialog class names.
 if(!center&&phase==='prepare'){
  const goBtns=visible(document,'button,a,[role="button"],.btn,.btn-sure,span,div')
   .filter(b=>/^继续沟通$/.test(text(b))&&!b.closest('li,.recommend-job'))
   .map(b=>b.closest('button,a,[role="button"],.btn,.btn-sure')||b)
  const promptBtn=[...new Set(goBtns)].find(b=>{
   for(let p=b.parentElement;p&&p!==document.body;p=p.parentElement){
    const t=text(p)
    if(t.length>600)break
    if(/已向\s*BOSS\s*发送消息|如需修改打招呼内容/.test(t)&&/留在此页/.test(t))return true
   }
   return false
  })
  if(promptBtn){
   const openKey=Symbol.for('shigang.chat.continued')
   if(window[openKey]!==attempt){
    window[openKey]=attempt
    promptBtn.click()
   }
   return '等待：已点击继续沟通，正在打开聊天窗口'
  }
 }
 const genericCompany=/^(?:科技|电子|信息|网络|软件|智能|自动化|技术|机械|实业|贸易|文化|传媒|教育|咨询|服务|管理|投资|金融|医疗|生物|工程|制造|设备|工业|能源|汽车|材料|环保|通信|物流|电商|控股|集团|有限|股份|责任|公司|招聘|人事|经理|主管|总监|HR)$/i
 const coreCompany=v=>clean(v).replace(/(?:有限责任|股份有限|集团有限|有限)?公司$/,'')
 const employerMatches=(raw,target)=>{
  const cTarget=clean(target),coreT=coreCompany(target)
  if(!cTarget)return false
  const cRaw=clean(raw),head=String(raw||'').split(/[·丨|]/)[0].trim()
  if(cRaw===cTarget||head===target||head.endsWith(' '+target)||head.endsWith('\n'+target))return true
  const chunks=String(raw||'').split(/[·丨|\n/／]+/).map(s=>s.trim()).filter(Boolean)
  const segs=[...chunks,...chunks.flatMap(s=>s.split(/\s+/)).filter(Boolean)]
  for(const seg of segs){
   const cSeg=clean(seg),coreS=coreCompany(seg)
   if(cSeg===cTarget)return true
   if(coreS.length>=2&&coreS===coreT&&!genericCompany.test(coreS))return true
   if(coreS.length>=3&&coreT.length>=3&&!genericCompany.test(coreS)&&(coreT.includes(coreS)||coreS.includes(coreT)))return true
  }
  return center&&cRaw.length<=cTarget.length+36&&(cRaw.includes(cTarget)||(coreT.length>=4&&!genericCompany.test(coreT)&&cRaw.includes(coreT)))
 }
 const titleMatches=(el,target)=>{
  const t=clean(target)
  if(!t)return false
  for(const raw of [text(el),el.title]){
   const s=clean(raw).replace(/^(?:沟通职位|当前职位|职位)[:：]?/,'')
   if(!s)continue
   if(s===t)return true
   if(t.length>=4&&s.startsWith(t)&&s.length<=t.length+24)return true
   if(t.length>=4&&s.includes(t)&&s.length<=t.length+28)return true
   const cut=s.match(/^(.{4,}?)\.{3,}(?:[\d\-Kk万千元薪·\s].*)?$/)
   if(cut&&t.startsWith(cut[1]))return true
  }
  return false
 }
 const roots=center?[]:visible(document,'.chat-dialog,.chat-conversation,.chat-window,.chat-im-dialog,[role="dialog"],.dialog-wrap,.dialog-container,.chat-container')
 // Keep the conversation boundary below the contact list and job recommendations.
 for(const field of visible(document,center?'#chat-input,.chat-input,[contenteditable="true"],textarea':'textarea,[contenteditable="true"]')){
  for(let p=field.parentElement;p&&p!==document.body;p=p.parentElement){
   if(p.querySelector('h1,.job-banner,.recommend-job,.friend-list,.contact-list'))break
   if(!visible(p,'button,a,span,div').some(x=>clean(text(x))==='发送'))continue
   if(center?visible(p,'span,b,a,strong,p,div,h1,h2,h3,h4,h5').some(x=>!x.closest('textarea,[contenteditable],.message-item,.chat-message-item,li')&&titleMatches(x,job.title)):hasGreeting(p)){
    if(!roots.includes(p))roots.push(p)
    break
   }
  }
 }
 // Some detail pages mount the chat in an unlabelled floating panel.
 if(!center&&!roots.length){
  for(const input of visible(document,'textarea,[contenteditable="true"]')){
   for(let p=input.parentElement;p&&p!==document.body;p=p.parentElement){
    if(p.querySelector('h1,.job-banner,.recommend-job'))break
    if(clean(text(p)).includes(clean(job.company))&&clean(text(p)).includes(clean(job.title))&&visible(p,'button,a,[role="button"],.btn-send,.send-btn').some(b=>clean(text(b))==='发送')){
     roots.push(p);break
    }
   }
  }
 }
 // Match only the active conversation's employer and posting, never a name or list entry.
 const matches=roots.filter(box=>{
  if(box.querySelector('.friend-list,.contact-list,.recommend-job,.job-list'))return false
  const parts=visible(box,'h1,h2,h3,h4,h5,span,b,a,strong,p,div').filter(x=>!x.closest('textarea,[contenteditable],.message-item,.chat-message-item,.recommend-job,li'))
  const exact=value=>parts.some(x=>[text(x),x.title].some(v=>clean(v)===clean(value)))
  const employer=exact(job.company)||parts.some(x=>{
   const raw=text(x)
   if(!raw||raw.length>80)return false
   if(center)return employerMatches(raw,job.company)||(x.title&&employerMatches(x.title,job.company))
   if(!x.matches('h2,h3,h4,h5,.boss-info,.boss-info-attr,.base-info,.chat-header,.chat-title,.chat-top,.chat-user-info,.position-content,[role="heading"]'))return false
   return employerMatches(raw,job.company)
  })
  if(!employer)return false
  if(center){
   const titleMatch=exact(job.title)||parts.some(x=>titleMatches(x,job.title))
   return titleMatch&&visible(box,'#chat-input,.chat-input,[contenteditable="true"],textarea').length===1
  }
  return exact(job.title)||hasGreeting(box)
 })
 const boxes=matches.filter(x=>!matches.some(y=>x!==y&&x.contains(y)))
 if(boxes.length>1)return '多个聊天窗口，无法唯一核对收件人'
 if(!boxes.length){
  if(phase==='receipt')return '等待：消息记录尚未显示'
  if(center)return '等待：消息中心未核对到对应公司和岗位'
  if(!roots.length&&visible(document,'a,button').some(x=>text(x)==='继续沟通'))return '等待：官网显示继续沟通，尚未看到会话'
  if(!roots.length&&visible(document,'textarea,[contenteditable="true"]').length)return '等待：发现输入框但无法确认收件人'
  return roots.length?'等待：聊天窗口未能核对公司和岗位':'等待：聊天窗口未出现'
 }
 const box=boxes[0]
 const own=visible(box,'.message-item.me,.message-item.self,.message-item.right,.message-item.item-myself,.chat-message-item.is-self,.message-item.is-self,.message-item.item-right')
 const found=own.filter(x=>[x,...visible(x,'.text,.message-content,.message-text,.text-content,p,span')].some(y=>text(y)===msg))
 for(const row of rows(box))if(confirmed(row,msg))found.push(row)
 const statusText=x=>clean(text(x)).replace(clean(msg),'')
 const isFailed=x=>x.matches('.failed,.send-fail')||!!x.querySelector('.failed,.send-fail')||/失败|撤回|重试/.test(statusText(x))
 const isSending=x=>x.matches('.sending')||!!x.querySelector('.sending')||/发送中/.test(statusText(x))
 if(phase==='inspect')return !center?'未在消息中心':found.some(x=>!isFailed(x)&&!isSending(x))?'已确认自定义消息':hasGreeting(box)?'平台已沟通，话术待发':'未查到匹配消息'
 if(phase==='prepare'&&center&&!hasGreeting(box))return '等待：消息中心尚无对应岗位招呼，未自动发送'
 if(phase==='receipt'){
  if(found.some(isFailed))return '官网提示消息失败，未重发'
  if(found.some(x=>!isSending(x)))return '已确认自定义消息'
  return '等待：未发现己方完整消息'
 }
 if(found.length)return '已有同文消息，未重复发送'
 const inputs=visible(box,'textarea,[contenteditable="true"],[contenteditable="plaintext-only"]').filter(x=>!x.disabled&&!x.readOnly)
 if(inputs.length!==1)return inputs.length?'多个输入框，未发送':'等待：聊天输入框未就绪'
 const normText=s=>String(s||'').replace(/\r\n/g,'\n')
 const field=inputs[0],read=()=>field.tagName==='TEXTAREA'?field.value.trim():text(field)
 const key=Symbol.for('shigang.chat.attempt')
 if(field[key]?.submitted)return '等待：未发现己方完整消息'
 if(phase==='prepare'){
  if(read())return '聊天框已有草稿，未覆盖'
  if(text(box).includes(msg))return '已有同文消息，未重复发送'
  field.focus()
  if(read())return '聊天框已有草稿，未覆盖'
  if(field.tagName==='TEXTAREA'){
   Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,msg)
   field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:msg}))
   field.dispatchEvent(new Event('change',{bubbles:true}))
  }else{
   try{
    if(typeof document.execCommand==='function'){
     const sel=window.getSelection?.()
     if(sel){const range=document.createRange();range.selectNodeContents(field);sel.removeAllRanges();sel.addRange(range)}
     document.execCommand('insertText',false,msg)
    }
   }catch{}
   if(normText(read())!==normText(msg)){
    field.textContent=msg
    field.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:msg}))
   }
  }
  field[key]={attempt,submitted:false}
  return '已填写，等待发送按钮'
 }
 if(phase!=='submit'||field[key]?.attempt!==attempt||normText(read())!==normText(msg))return '输入框或内容已变化，未发送'
 const candidates=visible(box,'button,a,[role="button"],.btn-send,.send-btn,.submit,.send,span,div')
  .filter(b=>!b.closest('.message-item,.chat-message-item,[contenteditable]')&&/^发\s*送$/.test(text(b)))
  .map(b=>b.closest('button,a,[role="button"],.btn-send,.send-btn,.submit,.send')||b)
 const unique=[...new Set(candidates)].filter(b=>box.contains(b)&&!candidates.some(y=>y!==b&&b.contains(y)))
 if(unique.length!==1)return unique.length?'多个发送按钮，未发送':'等待：未找到发送按钮'
 const button=unique[0]
 if(button.closest(':disabled,.disabled,.is-disabled,.btn-disabled,.send-disabled,.btn-send-disabled,[aria-disabled="true"]')||getComputedStyle(button).pointerEvents==='none')return '等待：发送按钮不可用'
 if(own.some(x=>text(x).includes(msg)))return '已有同文消息，未重复发送'
 field[key].submitted=true
 button.click()
 return '已提交自定义消息'
}
