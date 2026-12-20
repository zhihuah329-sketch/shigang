(job,click)=>{
 if(location.origin+location.pathname!==job.link)return '页面不匹配'
 const skip='.job-sec-text,.job-description,.recommend-job,.job-list,.chat-message-item,.message-item,footer,.footer'
 const text=(()=>{
  const out=[]
  for(const el of [document.body,...document.querySelectorAll('body *')]){
   if(!el||el.matches('script,style,noscript,template')||!el.getClientRects().length||el.closest(skip))continue
   for(const n of el.childNodes)if(n.nodeType===3){const s=n.nodeValue.trim();if(s)out.push(s)}
  }
  return out.join('\n')
 })()
 if(/安全验证|请完成验证|访问频繁|操作频繁|登录\/注册|沟通上限/.test(text))return '登录、验证或岗位受限'
 if(/职位已关闭|职位已下线/.test(text))return '岗位已关闭'
 const visible=s=>Array.from(document.querySelectorAll(s)).filter(x=>{
  if(!x.getClientRects().length)return false
  const st=getComputedStyle(x)
  return st.visibility!=='hidden'&&st.opacity!=='0'
 })
 const literal=s=>String(s||'').trim().replace(/\s+/g,' ')
 const matchesLabel=(el,expected)=>{
  const target=literal(expected)
  if(!target)return false
  if(literal(el.innerText)===target||literal(el.getAttribute('title'))===target)return true
  const first=literal(String(el.innerText||'').split('\n')[0])
  if(first===target)return true
  const direct=literal([...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join(' '))
  return direct===target
 }
 const matchesCompany=(el,expected)=>{
  if(matchesLabel(el,expected))return true
  const target=literal(expected)
  if(!target)return false
  const head=literal(String(el.innerText||'').split(/[·丨|\n]/)[0])
  if(head===target)return true
  if(head.length>=4&&(target.includes(head)||head.includes(target)))return true
  return false
 }
 const name=visible('.job-banner h1,.job-primary h1,h1').find(x=>!x.closest('.recommend-job,.job-list,li')&&matchesLabel(x,job.title))
 const company=visible('.sider-company a,.company-info a,.job-boss-info .company-name,.job-boss-info .boss-info-attr,.boss-info-attr,.job-company a,.level-list .company-name,a[href*="/gongsi/"]').find(x=>!x.closest('.recommend-job,.job-list,li')&&matchesCompany(x,job.company))
 if(!name||!company)return !name?'等待：职位名称未匹配':'等待：公司名称未匹配'
 const matches=visible('button,a,.btn-startchat').filter(b=>/^(立即沟通|继续沟通)$/.test(b.innerText.trim())&&!b.closest('li,.recommend-job'))
 if(matches.some(b=>b.innerText.trim()==='继续沟通'))return '已有沟通'
 if(matches.length!==1)return '等待：未找到唯一沟通按钮'
 const button=matches[0]
 if(button.matches(':disabled,.disabled,.is-disabled,.btn-disabled,[aria-disabled=true]')||getComputedStyle(button).pointerEvents==='none')return click?'官网沟通按钮不可用':'等待：官网沟通按钮不可用'
 if(!click)return '可沟通'
 if(document.visibilityState==='hidden')return '官网窗口未显示，未点击'
 button.scrollIntoView?.({block:'center'})
 button.click()
 return '已点击'
}
