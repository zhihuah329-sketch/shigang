(job,phase,account)=>{
 const current=location.origin+location.pathname
 if(!/^https:\/\/(?:[\w-]+\.)*zhaopin\.com$/.test(location.origin))return '页面不匹配'
 const text=e=>(e?.innerText||'').trim()
 const clean=s=>String(s||'').normalize('NFKC').replace(/\s+/g,'')
 const visible=s=>[...document.querySelectorAll(s)].filter(e=>{
  const style=getComputedStyle(e)
  return e.getClientRects().length&&style.visibility!=='hidden'&&style.opacity!=='0'&&!e.closest('[hidden],[aria-hidden=true]')
 })
 const body=text(document.body)
 if(/操作过于频繁|访问频繁|投递上限|投递次数已达|今日投递已达|账号异常|限制投递/.test(body))return '平台限制，停止本批'
 if(/Security Verification|安全验证|访问验证|请完成验证|拖动滑块|请先验证|验证码登录/i.test(document.title+'\n'+body)||
    visible('iframe[src*="captcha"],iframe[src*="verify"],.captcha-container,#tcaptcha_iframe').length)return '请完成官网验证'
 if(/登录|注册/.test(document.title)||visible('header a,.header a,.login-dialog,[role=dialog],.login-modal').some(e=>/^(登录|登录\/注册|登录注册)$|请先登录|扫码登录|短信登录/.test(clean(text(e)))))return '请登录智联'
 if(current!==job.link||document.readyState!=='complete')return '等待：目标职位页'
 const skip='.recommend-job,.recommend-list,.job-recommend,.joblist-box,.job-list,.job-description,.describtion__detail,aside .recommend,footer'
 const nodes=s=>visible(s).filter(e=>!e.closest(skip))
 const labels=nodes('header .user-name,.user-info__name,.user-center__name,.header__user-name,.user-name,.header .username,.zp-header .nickname,.nav-user__name,.user-info .name')
  .map(e=>clean(text(e).split('\n')[0])).filter(s=>s&&s.length<=40&&!/登录|注册|个人中心|退出/.test(s))
 const names=[...new Set(labels)]
 if(names.length>1||account&&names[0]!==account)return '智联账号已变化或无法核对'
 const name=names[0]||''
 const matches=(s,target)=>nodes(s).some(e=>[text(e).split('\n')[0],e.title,...[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent)].some(v=>clean(v)===clean(target)))
 if(/职位已关闭|职位已下线|职位已过期|该职位已停止招聘/.test(body))return '岗位已关闭'
 if(!matches('h1,.summary-plane__title,.summary-plane__title-name,.job-summary__name,.job-detail-summary__name,.job-title,.job-name,.jobinfo__name,.position-name',job.title))return '等待：职位名称未匹配'
 if(!matches('.company-name,.company__name,.company-info__name,.companyinfo__name,.company-detail__name,.summary-plane__company-name,.companyinfo a,.company a,a[href*="company.zhaopin.com/"],a[href*="/companydetail/"]',job.company))return '等待：公司名称未匹配'
 const actions=nodes('button,a,[role=button],.btn,.apply-btn,.delivery-btn,.summary-plane__button,.job-detail-summary__button,[class*="apply-button"],[class*="deliver-btn"]')
 const delivered=actions.some(e=>/^(已投递|已申请|已投递简历|已申请职位|继续沟通)$/.test(clean(text(e))))
 const success=nodes('[role=alert],[role=status],.toast,.el-message,.ant-message,.message,.delivery-success,.modal,[role=dialog],.dialog,.zp-message,[class*="dialog"],[class*="modal"],[class*="popup"]').some(e=>/(?:^(?:恭喜您[，,！!]?)?(?:简历)?(?:投递成功|申请成功|已成功投递)(?:[，。！!\s]|$)|已向对方发送简历(?:和打招呼语)?)/.test(text(e)))
  ||nodes('h1,h2,h3,h4,p,div,span').some(e=>/^已向对方发送简历(?:和打招呼语)?$/.test(clean(text(e))))
 if(delivered||success)return '已投递'
 const dialogs=nodes('[role=dialog],.modal,.dialog,.el-dialog,.ant-modal,.delivery-dialog,.resume-dialog')
 if(dialogs.some(e=>/登录|注册/.test(text(e))))return '请登录智联'
 if(phase==='receipt'){
  if(dialogs.some(e=>/选择简历|确认投递|选择投递|投递简历|简历确认|更换简历|填写信息/.test(text(e))))return '请在官网核对简历并完成投递'
  return '等待：未看到投递成功回执'
 }
 if(dialogs.length)return '官网有未处理的弹窗'
 const buttons=actions.filter(e=>/^(立即投递|投递简历|申请职位|立即申请|投递职位|投递)$/.test(clean(text(e))))
 if(buttons.length!==1)return '等待：投递按钮缺失或不唯一'
 const b=buttons[0]
 if(b.disabled||b.matches('[aria-disabled=true],.disabled')||getComputedStyle(b).pointerEvents==='none')return '等待：投递按钮不可用'
 if(b.closest('a[href^="http"]')||b.closest('[target=_blank]'))return '外部申请入口，已跳过'
 if(phase==='inspect')return '就绪|'+name
 if(phase!=='click'||name!==account||document.visibilityState!=='visible')return '页面变化，未点击'
 const r=b.getBoundingClientRect()
 const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
 if(!top||!b.contains(top))return '投递按钮被遮挡，未点击'
 b.click()
 return '已点击'
}
