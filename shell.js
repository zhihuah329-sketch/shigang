const brand='BRAND_IMAGE'
const glyphs={
 home:'M3 10l9-7 9 7v10h-6v-7H9v7H3Z',
 jobs:'M3 7h18v13H3z M8 7V4h8v3 M3 12q9 4 18 0 M12 12v4',
 history:'M12 7v5l3 2 M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9Z',
 board:'M3 4h18v16H3z M9 4v16 M15 4v16',
 user:'M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z M4 20a8 8 0 0 1 16 0',
 file:'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 17h6',
 ai:'M10 3q0 8 8 9-8 1-8 9-1-8-8-9 7-1 8-9 M19 2v6 M16 5h6',
 login:'M14 4h6v16h-6 M3 12h13 M10 7l5 5-5 5',
 confirm:'M12 2l8 3v7q-1 6-8 10-7-4-8-10V5z M8 11l3 3 5-5',
 message:'M4 5h16v11H9l-5 4V5z M8 10h8 M8 13h5',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l6 6',
 back:'M10 5l-7 7 7 7 M3 12h18',
 save:'M4 15v5h16v-5 M12 3v12 M7 10l5 5 5-5',
 switch:'M4 7h16l-4-4 M20 17H4l4 4',
 exit:'M10 4H4v16h6 M9 12h12l-4-4 M21 12l-4 4',
 start:'M5 11L21 3l-6 18-4-7z M11 14L21 3',
 stop:'M6 6h12v12H6Z',
 lock:'M6 11h12v9H6z M8 11V8a4 4 0 0 1 8 0v3',
 check:'M5 12l4 4 10-9',
 palette:'M12 3a9 9 0 0 0 0 18h1.5a2 2 0 0 0 0-4H13a1.5 1.5 0 0 1 0-3h3.5A4.5 4.5 0 0 0 12 3Z M7.5 10.5h.01 M10 7.5h.01 M14.5 7.5h.01 M16.5 10.5h.01'
}
const themePresets=[
 {id:'teal',name:'拾岗青绿（默认）',accent:'#006d63',rail:'#0f232e',bg:'#f2f6f8',surface:'#ffffff',titlebar:'#0f232e'},
 {id:'indigo',name:'靛蓝岩黑',accent:'#4f46e5',rail:'#11131a',bg:'#f5f6f9',surface:'#ffffff',titlebar:'#11131a'},
 {id:'ocean',name:'海盐蔚蓝',accent:'#0284c7',rail:'#0c1e2e',bg:'#f3f7fa',surface:'#ffffff',titlebar:'#0c1e2e'},
 {id:'stone',name:'石墨暖灰',accent:'#334155',rail:'#18181b',bg:'#f6f5f2',surface:'#ffffff',titlebar:'#18181b'},
 {id:'amber',name:'琥珀咖啡',accent:'#c2670a',rail:'#1f1813',bg:'#faf7f4',surface:'#ffffff',titlebar:'#1f1813'},
 {id:'light',name:'浅色极简',accent:'#006d63',rail:'#ffffff',bg:'#f3f6f8',surface:'#ffffff',titlebar:'#ffffff'}
]
const defaultTheme=themePresets[0]
function loadTheme(){
 try{
  const saved=JSON.parse(localStorage.getItem('shigangTheme')||'null')
  if(saved&&typeof saved==='object')return {...defaultTheme,...saved}
 }catch{}
 return {...defaultTheme}
}
function hexRgb(h){
 const m=/^#([0-9a-f]{6})$/i.exec(String(h||'').trim())
 if(!m)return [0,109,99]
 const n=parseInt(m[1],16)
 return [(n>>16)&255,(n>>8)&255,n&255]
}
function mixHex(a,b,t){
 const [r1,g1,b1]=hexRgb(a),[r2,g2,b2]=hexRgb(b)
 const ch=(x,y)=>Math.round(x+(y-x)*t).toString(16).padStart(2,'0')
 return '#'+ch(r1,r2)+ch(g1,g2)+ch(b1,b2)
}
function isDarkHex(h){
 const [r,g,b]=hexRgb(h)
 return (0.299*r+0.587*g+0.114*b)<150
}
function applyTheme(cfg=loadTheme(),persist=false){
 const t={...defaultTheme,...cfg}
 const okHex=v=>/^#[0-9a-f]{6}$/i.test(String(v||''))
 const accent=okHex(t.accent)?t.accent:defaultTheme.accent
 const rail=okHex(t.rail)?t.rail:defaultTheme.rail
 const bg=okHex(t.bg)?t.bg:defaultTheme.bg
 const surface=okHex(t.surface)?t.surface:defaultTheme.surface
 const titlebar=okHex(t.titlebar)?t.titlebar:rail
 const title=String(t.title||'拾岗').trim().slice(0,40)||'拾岗'
 const darkRail=isDarkHex(rail)
 const vars={
  '--accent':accent,
  '--accent-hover':mixHex(accent,'#000000',0.16),
  '--accent-soft':mixHex(accent,'#ffffff',0.89),
  '--accent-line':mixHex(accent,'#ffffff',0.68),
  '--accent-ink':mixHex(accent,'#000000',0.24),
  '--bg':bg,
  '--surface':surface,
  '--surface-2':mixHex(surface,bg,0.55),
  '--rail-bg':rail,
  '--rail-bg-2':darkRail?mixHex(rail,'#000000',0.24):mixHex(rail,'#000000',0.02),
  '--rail-border':darkRail?mixHex(rail,'#ffffff',0.12):'#e2e8f0',
  '--rail-ink':darkRail?'#eef4f7':'#132833',
  '--rail-muted':darkRail?'#8ca7b4':'#607684',
  '--rail-hover':darkRail?'rgba(255,255,255,.08)':'rgba(15,23,42,.05)',
  '--rail-active':darkRail?mixHex(rail,accent,0.3):mixHex(accent,'#ffffff',0.88),
  '--rail-active-ink':darkRail?mixHex(accent,'#ffffff',0.68):mixHex(accent,'#000000',0.2),
  '--rail-indicator':darkRail?mixHex(accent,'#ffffff',0.44):accent,
  '--rail-foot':darkRail?mixHex(rail,'#000000',0.36):mixHex(rail,'#000000',0.03),
  '--rail-cta-bg':darkRail?`linear-gradient(135deg,${mixHex(accent,'#ffffff',0.52)},${mixHex(accent,'#ffffff',0.26)})`:accent,
  '--rail-cta-ink':darkRail?mixHex(accent,'#000000',0.65):'#ffffff',
  '--hero-a':darkRail?rail:mixHex(accent,'#0f172a',0.62),
  '--hero-b':mixHex(accent,'#0f172a',0.18),
  '--hero-sub':mixHex(accent,'#ffffff',0.64)
 }
 const rootStyle=document.documentElement.style
 for(const [k,v] of Object.entries(vars))rootStyle.setProperty(k,v)
 if(persist)localStorage.setItem('shigangTheme',JSON.stringify({id:t.id||'custom',accent,rail,bg,surface,titlebar,title}))
 host('chrome:'+titlebar+'|'+title)
 return {id:t.id||'custom',accent,rail,bg,surface,titlebar,title}
}
function resetTheme(){
 localStorage.removeItem('shigangTheme')
 return applyTheme(defaultTheme,false)
}
function icon(k){return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`}
const pages=['工作台','岗位库','跟进看板','用户中心','AI 接口']
const row=(k,label,id=k,extra='')=>`<button type="button" data-act="${id}">${icon(k)}<span>${label}</span>${extra}</button>`
const host=cmd=>window.chrome?.webview?.postMessage('ui:'+cmd)
const pageLabels={0:'工作台',1:'岗位库',2:'跟进看板',3:'用户中心',4:'AI 接口',5:'沟通记录',6:'待沟通清单'}
let navHistory=[],navSkipPush=false
function currentNavEntry(extra={}){
 const tab=typeof userTab==='string'?userTab:'profile'
 const tabName=tab==='agent'?'话术 Agent':tab==='batch'?'批量生成':tab==='appearance'?'外观设置':'用户中心'
 return {page,userTab:tab,label:extra.label||(page===3?tabName:(pageLabels[page]||'上一页')),...extra}
}
function pushNav(entry){
 if(navSkipPush||!entry)return
 const prev=navHistory.at(-1)
 if(prev&&prev.page===entry.page&&prev.userTab===entry.userTab&&!entry.reopenReview&&!prev.reopenReview)return
 navHistory.push(entry)
 if(navHistory.length>20)navHistory.shift()
 updateAppBackBtn()
}
function updateAppBackBtn(){
 const btn=$('#appBackBtn')
 const top=navHistory.at(-1)
 if(btn){
  btn.disabled=!top
  btn.title=top?'返回 '+top.label:'暂无上一页'
  const span=btn.querySelector('span')
  if(span)span.textContent=top?'返回 · '+top.label:'返回上一页'
 }
 const inline=$('#pageBackBtn')
 if(inline){
  inline.hidden=!top
  if(top)inline.textContent='← 返回'+top.label
 }
}
function goPrevPage(){
 const target=navHistory.pop()
 updateAppBackBtn()
 if(!target)return
 navSkipPush=true
 try{
  if(target.page===3&&typeof userCenterScreen==='function'){page=3;markPage(3);userCenterScreen(target.userTab||'profile')}
  else if(typeof render==='function')render(target.page)
 }finally{navSkipPush=false}
 if(target.reopenReview?.length&&typeof openReview==='function'){
  const jobs=target.reopenReview.map(link=>db.jobs.find(j=>j.link===link&&j.state==='待沟通')).filter(Boolean)
  if(jobs.length)openReview(jobs)
 }
}
function initMenu(){
 applyTheme(loadTheme(),false)
 $('nav').innerHTML=`<div class=wordmark><img src="${brand}" alt=""><span>拾岗</span><small>vVERSION_TAG</small></div>
 <div class=navTop>
  <button type="button" data-act="start">${icon('start')}<span id=queueTitle>BOSS 待沟通</span><span id=pendingBadge></span></button>
  <button type="button" data-act="appBack" id=appBackBtn class=appBackBtn disabled>${icon('back')}<span>返回上一页</span></button>
  <small id=zlHint hidden style="color:var(--rail-ink);line-height:1.5"></small>
  <button type="button" data-act="zlResume" style="display:none;background:var(--accent);color:white">已核对，继续本批</button>
  <button type="button" data-act="stop" style="display:none">${icon('stop')}<span>停止本批</span></button>
 </div>
 <div class=menu>
  <div class=navGroup>
   ${row('home',pages[0],'0')}
   ${row('jobs',pages[1],'1','<span id=badge></span>')}
   ${row('history','沟通记录','5')}
   ${row('board',pages[2],'2')}
   ${row('user',pages[3],'3','<span id=profileDot class=navDot title="完善个人经历"></span>')}
   ${row('ai',pages[4],'4','<span id=aiDot class=navDot title="AI 模型状态"></span>')}
  </div>
  <div class=navSep><span id=siteName>招聘官网</span><button type="button" data-act="back" class=iconBtn title="返回上一页" aria-label="返回上一页">${icon('back')}</button></div>
  <div class=navGroup>
   ${row('search','职位搜索','search')}
   ${row('save','收录当前列表','save')}
   <button type="button" data-act="messages">${icon('message')}<span id=siteMsgLabel>BOSS 消息</span></button>
  </div>
  <div class=navSep><span>偏好设置</span></div>
  <div class=navGroup>
   ${row('palette','外观与配色','theme')}
   ${row('switch','切换档案','switch')}
   ${row('exit','退出登录','exit')}
  </div>
 </div>
 <div id=userCard class=userCard>
  <div class=userRow>
   <button type="button" data-act="3" class=userMain title="打开用户中心">
    <span id=userAvatar class=userAvatar>?</span>
    <span class=userMeta><b id=accountLabel>未连接</b><small id=authStateText>点击完善个人档案</small></span>
   </button>
   <button type="button" data-act="theme" class="iconBtn cTheme" title="外观与配色设置" aria-label="外观设置">${icon('palette')}</button>
   <button type="button" data-act="switch" class="iconBtn cSwitch" title="切换账号 / 档案" aria-label="切换账号">${icon('switch')}</button>
   <button type="button" data-act="exit" class="iconBtn cExit" title="退出当前登录" aria-label="退出登录">${icon('exit')}</button>
  </div>
  <div id=userAuthBar class=userAuthBar>
   <button type="button" data-act="login">${icon('login')}<span id=siteLoginLabel>BOSS 登录</span></button>
   <button type="button" data-act="confirm" id=confirmAccBtn class=confirmBtn>${icon('confirm')}<span>确认账号</span></button>
  </div>
  <div id=authPrompt class=authPrompt hidden></div>
  <small id=runState aria-live=polite>仅在本机保存</small>
 </div>`
 $('nav').onclick=e=>{
  const a=e.target.closest('button')?.dataset.act
  if(!a)return
  if(a==='appBack'){host('desk');dlg.close();goPrevPage();return}
  if(a==='theme'){host('desk');dlg.close();pushNav(currentNavEntry());page=3;markPage(3);userCenterScreen('appearance');return}
  if(a==='exit'){showAuthPrompt('exit');return}
  if(a==='cancelAuth'){clearAuthPrompt();host('cancelBind');return}
  if(a==='confirmBind'||a==='zlConfirmBind'||a==='exitNow'){clearAuthPrompt();host(a);return}
  if(/^[0-5]$/.test(a)||a==='start'){
   host('desk');dlg.close()
   if(a==='start'){render(6)}else render(+a)
  }else if(a==='login'){if(isZL()){host('desk');choosePlatform('zl',0);host('zlLogin')}else{host('desk');choosePlatform('boss',0);host('login')}}else if(a==='confirm'){host(isZL()?'zlConfirm':'confirm')}else if(a==='messages'){host(isZL()?'zlMessages':'messages')}else if(a==='search'){host('desk');findBoss(true)}else host(a)
 }
}
function clearAuthPrompt(){
 const box=$('#authPrompt')
 if(box){box.hidden=true;box.innerHTML=''}
}
function showAuthPrompt(mode,name='',saved=''){
 const box=$('#authPrompt')
 if(!box)return
 box.hidden=false
 if(mode==='bind'){
  box.innerHTML=`<p>检测到 BOSS 账号 <b>${esc(name)}</b>，确认绑定本档案？（真实沟通仍需单独确认）</p><div class=authPromptBtns><button type="button" data-act="confirmBind" class=confirmBtn>确认绑定</button><button type="button" data-act="cancelAuth">取消</button></div>`
 }else if(mode==='zlBind'){
  box.innerHTML=`<p>检测到智联账号 <b>${esc(name)}</b>，确认绑定本档案？（真实投递仍需单独确认）</p><div class=authPromptBtns><button type="button" data-act="zlConfirmBind" class=confirmBtn>确认绑定</button><button type="button" data-act="cancelAuth">取消</button></div>`
 }else if(mode==='mismatch'||mode==='zlMismatch'){
  box.innerHTML=`<p>当前${mode==='zlMismatch'?'智联':'BOSS'}官网为 <b>${esc(name)}</b>，与已绑定账号 <b>${esc(saved)}</b> 不符。</p><div class=authPromptBtns><button type="button" data-act="switch" class=confirmBtn>切换档案</button><button type="button" data-act="cancelAuth">关闭</button></div>`
 }else if(mode==='exit'){
  box.innerHTML=`<p>清除当前档案的 BOSS 和智联网页登录状态？（保留本地简历和记录）</p><div class=authPromptBtns><button type="button" data-act="exitNow" class=dangerConfirm>确认退出</button><button type="button" data-act="cancelAuth">取消</button></div>`
 }
}
function confirmAppExit(running=false){
 modal('确认退出拾岗',`<p>${running?'当前正在执行批量投递，退出将立即中止后续操作（已触发的沟通无法撤回）。确定要退出吗？':'本机岗位库、个人经历和配色设置均已自动保存。确定要退出拾岗吗？'}</p>
 <div class=row style="justify-content:flex-end;gap:8px;margin-top:16px">
  <button type=button onclick="dlg.close()">继续使用</button>
  <button type=button id=confirmQuitBtn style="background:#dc2626;border-color:#dc2626;color:#fff">确认退出软件</button>
 </div>`)
 $('#confirmQuitBtn').onclick=()=>{dlg.close();host('quitNow')}
}
function avatarMarkup(fallback,source){
 const key=(source||(typeof isZL==='function'&&isZL()?'zl':'boss'))==='zl'?'zlAvatar':'avatar'
 const url=typeof db==='object'&&typeof db?.[key]==='string'&&/^https:\/\//i.test(db[key])?db[key]:''
 return url?`<span>${esc(fallback)}</span><img src="${esc(url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:esc(fallback)
}
function markPage(p){
 if(!$('#accountLabel'))initMenu()
 $('#badge').textContent=currentJobs().length||''
 $('#queueTitle').textContent=isZL()?'智联待投递':'BOSS 待沟通'
 const pendingCount=isZL()?zlPending().length:pendingJobs().length
 const pb=$('#pendingBadge')
 if(pb){pb.textContent=pendingCount||'';pb.hidden=!pendingCount}
 $('#siteName').textContent=platformName()+' 官网'
 const msgLabel=$('#siteMsgLabel')
 if(msgLabel)msgLabel.textContent=isZL()?'智联投递 / 消息':'BOSS 消息'
 const loginLabel=$('#siteLoginLabel')
 if(loginLabel)loginLabel.textContent=isZL()?'智联登录':'BOSS 登录'
 const confirmBtn=$('#confirmAccBtn')
 if(confirmBtn)confirmBtn.hidden=false
 const authBar=$('#userAuthBar')
 if(authBar)authBar.classList.remove('single')
 const activeWho=isZL()?zlWho:who
 $('#accountLabel').textContent=activeWho||(isZL()?'未连接智联':'未连接 BOSS')
 const av=$('#userAvatar')
 if(av)av.innerHTML=avatarMarkup(activeWho?Array.from(activeWho.trim())[0]:'?',isZL()?'zl':'boss')
 const stateText=$('#authStateText')
 if(stateText)stateText.textContent=activeWho?'已绑定 · 进入用户中心':'未授权 · 去用户中心'
 const card=$('#userCard')
 if(card)card.classList.toggle('connected',!!activeWho)
 const aiDot=$('#aiDot')
 if(aiDot)aiDot.classList.toggle('ready',Boolean(typeof config==='object'&&config?.endpoint&&config?.model))
 const profileDot=$('#profileDot')
 if(profileDot){
  const hasExp=typeof enabledExperiences==='function'?enabledExperiences().length>0:Boolean((db.intro||'').trim())
  profileDot.classList.toggle('ready',hasExp)
 }
 const activeKey=p===6?'start':(p===3&&typeof userTab==='string'&&userTab==='appearance'?'theme':String(p))
 $('nav').querySelectorAll('.menu [data-act],.navTop [data-act]').forEach(b=>b.classList.toggle('on',b.dataset.act===activeKey))
 updateAppBackBtn()
}
function showStatus(s){$('#runState').textContent=s}
function welcome(){
 dlg.className='welcome'
 const statusLabel=who?'已连接 · '+esc(who):'未连接'
 dlg.innerHTML=`<div class=welcomeHead>
  <img alt="" src="${brand}">
  <div><h2>选择招聘平台</h2><small>拾岗 vVERSION_TAG · 本机独立档案</small></div>
  <span class="welcomePill${who?' ok':''}">${statusLabel}</span>
 </div>
 <div class=welcomeGrid>
  <div class=welcomeBox>
   <h3>权限与边界</h3>
   <ul>
    <li>${icon('save')}<div><b>仅本地收录</b><span>岗位、经历和沟通记录只保存在当前本机档案</span></div></li>
    <li>${icon('confirm')}<div><b>BOSS 逐批确认发送</b><span>打开名单不会联系任何人，点击最终确认后才逐家沟通</span></div></li>
    <li>${icon('lock')}<div><b>核对投递内容</b><span>BOSS 发话术，智联可能直接发送官网默认简历</span></div></li>
   </ul>
  </div>
  <div class=welcomeBox>
   <h3>使用流程</h3>
   <ol>
    <li><em>1</em><div><b>选择 BOSS 或智联招聘</b><span>两个平台均支持独立登录并绑定到当前档案</span></div></li>
    <li><em>2</em><div><b>在「用户中心」填个人经历</b><span>配置画像和项目经历，让 Agent 生成专属话术</span></div></li>
    <li><em>3</em><div><b>收录职位并确认投递</b><span>筛选匹配岗位后逐家核对发送</span></div></li>
   </ol>
  </div>
 </div>
 <div class=welcomeActions>
  <button id=authorize class=on>打开 BOSS 并登录　→</button>
  <button id=openZL type=button>进入智联招聘工作台　→</button>
  <div class=welcomeSub>
   <button id=pickProfile type=button>切换 / 新建档案</button>
   <button id=skip type=button>继续上次的平台</button>
  </div>
  <small>第三方工具，未确认平台允许代发，请注意账号受限风险；随时可在左下角账号卡片中切换或退出。</small>
 </div>`
 dlg.onclose=()=>{dlg.className='';dlg.onclose=null}
 $('#openZL').onclick=()=>{dlg.close();choosePlatform('zl',0)}
 $('#authorize').onclick=()=>{dlg.close();choosePlatform('boss',0);host('login')}
 $('#pickProfile').onclick=()=>{dlg.close();host('switch')}
 $('#skip').onclick=()=>dlg.close()
 dlg.showModal()
}
function switchAccount(current,profiles){
 const bound=profiles.filter(p=>p.key!==current&&!/^未绑定\s*·/.test(p.label))
 const unbound=profiles.filter(p=>p.key!==current&&/^未绑定\s*·/.test(p.label))
 const active=profiles.find(p=>p.key===current)
 modal('账号与独立档案','<p class=muted style="margin:-4px 0 12px">每个档案的岗位库、个人经历和登录状态相互隔离。切换后请重新确认 BOSS 身份并填写 API 密钥。</p><div id=profiles></div><div class=profileFoot><button class=on id=newProfile>＋ 新建独立档案</button></div>')
 const box=$('#profiles')
 const addGroup=(title,items,tag,disabled=false)=>{
  if(!items.length)return
  const head=document.createElement('div');head.className='profileGroup';head.textContent=title
  box.append(head)
  for(const p of items){
   const b=document.createElement('button')
   b.className='profileRow'
   const name=document.createElement('span');name.className='profileName';name.textContent=p.label
   const pill=document.createElement('span');pill.className='profileTag'+(disabled?' current':tag==='已绑定'?' bound':'');pill.textContent=tag
   b.append(name,pill)
   b.disabled=disabled
   b.onclick=()=>host('profile:'+p.key)
   box.append(b)
  }
 }
 if(active)addGroup('当前档案',[active],'使用中',true)
 addGroup('已绑定账号',bound,'已绑定')
 addGroup('未绑定空档案',unbound,'未绑定')
 $('#newProfile').onclick=()=>host('new')
}

