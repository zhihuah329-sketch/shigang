(()=>{
 if(location.origin!=='https://www.zhipin.com'||!(location.pathname.startsWith('/web/geek/jobs')||location.pathname==='/web/geek/job'))return {hint:'请进入 BOSS 职位搜索列表后再收录。'}
 const rows=[],seen=new Set()
 const companySelector='.company-name,.boss-name .company,.company-text a,a[href*="/gongsi/"]'
 for(const a of document.querySelectorAll('a[href*="/job_detail/"]')){
  if(!a.getClientRects().length||a.origin!==location.origin||!/^\/job_detail\/[\w~-]+\.html$/.test(a.pathname))continue
  if(seen.has(a.pathname))continue
  let p=a.closest('.job-card-wrapper,.job-card-box,.job-card-wrap,.job-card-item,.job-card,li')||a.parentElement
  while(p&&p!==document.body&&!p.querySelector(companySelector))p=p.parentElement
  if(!p||p===document.body||new Set([...p.querySelectorAll('a[href*="/job_detail/"]')].map(el=>el.pathname)).size!==1)continue
  const val=s=>p.querySelector(s)?.innerText?.trim()
  const lines=p.innerText.split('\n').map(s=>s.trim())
  const company=val('.company-name')||val(companySelector)
  const names=[...new Set([...p.querySelectorAll('.boss-name,.boss-info .name,.recruiter-name,.job-boss-info .name,.boss-info-attr .name')]
   .filter(x=>x.getClientRects().length&&!x.closest('.recommend-job,.company-info'))
   .map(x=>x.innerText.trim().split(/[·丨|\n]/)[0].trim().replace(/\s+(?:刚刚活跃|在线|今日活跃|招聘者|HR|人事).*$/i,''))
   .filter(v=>v!==company&&/^(?:[\u3400-\u9fff]{1,5}(?:女士|先生|经理|老师|总监|主管)|[\u3400-\u9fff]{2,4}|[a-zA-Z][a-zA-Z .-]{1,28})$/.test(v)&&!/(?:人事|招聘|HR|公司|活跃|在线|总监$|负责人)/i.test(v)))]
  const cardRecruiter=names.length===1?names[0]:''
  const city=val('.job-area,.job-location,.job-area-wrapper,.job-info .area')||lines.find(s=>/^[\u3400-\u9fff]{2,6}(?:市|区|县)?·[\u3400-\u9fff]{2,8}$/.test(s)&&!/(?:招聘|经理|总监|主管|HR|女士|先生|轮|上市|融资|\d+人|\d+天|\d+月|以上|以内)/.test(s))||''
  const title=val('.job-name,.job-title .name')||a.innerText.trim().split('\n')[0]
  const qualifications=[...p.querySelectorAll('.job-degree,.job-education,.education,.degree,.job-info .tag-list li,.job-info .tag-list span,.job-info li,.job-card-body .tag-list li,.job-card-footer .tag-list li,.tag-list li,.job-labels span,.job-limit span')]
   .filter(x=>x.getClientRects().length&&!x.closest('.company-info,.company-tag-list,.job-name,.job-title,a'))
   .map(x=>x.innerText.trim().replace(/\s/g,''))
   .filter(t=>/^(?:学历(?:要求)?[:：]?)?(?:大专|专科|本科|硕士|博士|初中|高中|中专|中专\/中技|中技|高中以下)(?:及以上|以上)?$|^学历(?:要求)?[:：]?不限$/.test(t))
  const education=new Set(qualifications).size===1?qualifications[0]:''
  const cardContacted=[...p.querySelectorAll('button,a,.btn,.chat-status,.job-status,.start-chat-btn')].some(el=>el.getClientRects().length&&/^(?:继续沟通|已沟通)$/.test((el.innerText||'').trim()))
  if(title&&company){
   seen.add(a.pathname)
   rows.push({title,city,company,education,cardRecruiter,cardContacted,link:a.origin+a.pathname,note:lines.join(' ').slice(0,600),pay:val('.salary')||lines.find(s=>/元\/天|\dK/i.test(s))||''})
  }
 }
 return rows.length?rows:{hint:document.querySelector('a[href*="/job_detail/"]')?'找到职位链接，但未读到完整卡片。请检查页面显示后点「收录当前列表」。':'当前页未读到职位链接，请检查页面是否加载完成或需要登录验证。'}
})()
