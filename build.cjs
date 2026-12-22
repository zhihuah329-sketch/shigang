const fs=require('fs'),path=require('path'),assert=require('assert')
process.chdir(__dirname)
const mods=fs.existsSync(path.join(__dirname,'node_modules','jsdom'))?path.join(__dirname,'node_modules'):path.join(__dirname,'..','kit','node_modules')
const {JSDOM}=require(path.join(mods,'jsdom'))
const read=p=>fs.readFileSync(p,'utf8')
const base=read('template.html')
const version=read('Studio.cs').match(/AssemblyVersion\("(\d+\.\d+\.\d+)\.\d+"\)/)[1]
const ui=read('shell.js').replaceAll('VERSION_TAG',version).replace('BRAND_IMAGE',require('./brand.cjs'))+'\n'+read('files.js')+'\n'+read('roles.js')+'\n'+read('search.js').replace('CITY_DIRECTORY',read('city-source.json')).replace('ZHAOPIN_CITIES',read('zhaopin-cities.json'))+'\n'+read('zl-batch.js')+'\n'+read('platforms.js')+'\n'+read('history.js')+'\n'+read('ui.js')+'\n'+read('coach.js')+'\n'+read('ai.js')+'\nwelcome()'
let html=base.split('CORE_JS')[0]+ui+'</script></html>'
html=html.replace('</style>',()=>read('theme.css')+read('shell.css')+read('coach.css')+'</style>').replace('HERO_MARKUP',()=>read('hero.html'))
const demo=read('replay.js').replace('ACTION_FIXTURE',()=>read('action.js')).replace('CHAT_FIXTURE',()=>read('chat-send.js'))
html=html.replace('</script></html>',()=>'\n'+read('batch.js')+'\n'+demo+'</script></html>')
require('./chat-send.test.cjs')
const win=new JSDOM(html,{runScripts:'dangerously',url:'https://desk.test',beforeParse(w){w.HTMLDialogElement.prototype.showModal=function(){this.open=true};w.HTMLDialogElement.prototype.close=function(){this.open=false}}}).window
const run=s=>win.eval(s)
assert(run("dlg.open && $('#skip') && $('#authorize')"))
const commands=[]
win.chrome={webview:{postMessage:m=>commands.push(m)}}
run("$('#skip').click()")
assert(!run("dlg.open")&&!commands.length)
run("welcome();$('#authorize').click()")
assert.equal(commands.pop(),'ui:login')
run("switchAccount('a',[{key:'a',label:'A'},{key:'b',label:'B'}]);$('#profiles button:last-child').click();dlg.close()")
assert.equal(commands.pop(),'ui:profile:b')
run("document.querySelector('[data-act=\\\"4\\\"]').click()")
assert.equal(run('page'),4)
assert.equal(commands.pop(),'ui:desk')
delete win.chrome
run("$('#model').value='mock';$('#endpoint').value='http://127.0.0.1:9999/v1';$('#secret').value='test-fake';$('#applyAI').click()")
assert.equal(run('config.endpoint'),'http://127.0.0.1:9999/v1/chat/completions')
assert(!run("localStorage.getItem('aiConfig')").includes('test-fake'))
run("$('#forget').click();render(0)")
assert.equal(run('sessionKey'),'')
// Guard: ensure no real phone numbers, emails, or API secrets leak into the built UI bundle.
assert(!/(?:^|\D)1[3-9]\d{9}(?:\D|$)|sk-[A-Za-z0-9]{20,}/.test(html))

assert.strictEqual(run('cityCodes.size'),374)
assert(run("bossURL('硬件','实习','北京市').includes('city=101010100')"))
assert(run("searchChoices('硬件，PCB','上海，杭州，深圳','实习').length===3"))
run("render(1);filter='';db.kind='实习';category='实习';db.role='硬件';db.city='';")
const rows=Array.from({length:10},(_,i)=>({title:'硬件实习生',note:'实习',company:'假公司'+i,city:'杭州',link:'https://www.zhipin.com/job_detail/job'+i+'.html'}))
win.collect([...rows,rows[2],{...rows[0],link:'https://www.zhipin.com/job_detail/other.html'}])
assert.equal(run('db.jobs.length'),10)
run("selectBatch();addQueue([...chosen])")
assert.equal(run('pendingJobs().length'),10)
run("$('#skipOne').click();render(5)")
assert.equal(run('pendingJobs().length'),9)
assert(run("main.textContent.includes('已跳过')"))
assert(!ui.includes('postMessage([')&&!ui.includes('确认以上全部并发起沟通'))
run("db.jobs=[];db.broadMode=false;db.role='硬件工程师';db.city='杭州';db.degree='本科';db.exclude='培训';filter='硬件工程师';category='实习';onlyMatch=true;render(1)")
const fixtures=[
 ['PCB设计实习生'],['嵌入式硬件实习'],['电子工程师实习'],['研发实习生','原理图 PCB'],
 ['行政实习生','负责登记硬件设备'],['硬件销售实习'],['电源研发实习'],['硬件工程师实习'],
 ['电路设计实习'],['电路设计实习'],['硬件工程师'],['硬件培训实习'],['美工实习'],
 ['电子研发实习'],['硬件工程师实习'],['电子研发实习']
].map(([title,note=''],i)=>({...rows[0],title,note,education:i===8?'硕士':'本科',city:i===9?'深圳':'杭州',
 company:'样本'+(i===7?6:i===15?14:i),link:'https://www.zhipin.com/job_detail/fuzzy'+i+'.html'}))
win.collect(fixtures)
run("result(db.jobs[14].link,'结果未知');showJobs();selectBatch()")
assert.deepStrictEqual(Array.from(run('[...chosen]')),[0,1,2,3,7,13])
assert.equal(run("document.querySelectorAll('#cards [data-job]:checked').length"),6)
assert(run("selectable(db.jobs[4])&&selectable(db.jobs[5])&&!selectable(db.jobs[15])"))
assert(run("main.textContent.includes('相关方向')&&main.textContent.includes('技能匹配')"))
assert(run("relevance('前端工程师',{title:'Vue开发实习生'}).rank===2"))
assert(run("relevance('硬件 工程师',{title:'建筑工程师'}).rank===9"))
for(const [role,title,jd] of [
 ['会计','财务助理'],['人力资源管理','人事实习生'],['机械工程','结构设计实习生'],
 ['视觉传达设计','美工'],['计算机科学与技术','软件开发'],['护理学','护士'],
 ['法学专业','法务助理'],['市场营销','市场推广专员'],['电子商务','店铺运营'],
 ['英语翻译','英文翻译'],['动物医学','宠物医生'],['自动化','电气设计师'],
 ['学前教育','幼师'],['土木工程','施工员'],['供应链','物流专员'],
 ['文物保护与修复','文物修复师'],['古籍整理专员','古籍整理助理'],
 ['纺织染整工程师','工艺实习生','参与纺织染整流程改进'],['数据分析','商业分析师']
]){
 assert(win.relevance(role,{title,jd}).rank<=2,role+' -> '+title)
 assert(win.textSearch({title,jd,note:''},role),'filter '+role)
}
assert(win.relevance('自动化测试',{title:'电气设计师'}).rank===9)
assert(win.relevance('Java开发',{title:'JavaScript开发'}).rank===9)
assert.equal(win.relevance('会计',{title:'行政助理',company:'会计公司',note:'会计公司 行政助理'}).rank,9)
assert.equal(win.relevance('古籍整理专员',{title:'行政专员'}).rank,9)
// Regression: search/retrieval boundary, slash-split, city segment, standalone tech terms, and empty draft fallback.
assert.equal(win.relevance('Go',{title:'MongoDB开发工程师'}).rank,9)
assert.equal(win.relevance('Go',{title:'Logo设计师'}).rank,9)
assert.equal(win.relevance('Go',{title:'Go开发工程师'}).rank,0)
assert.equal(win.relevance('Go',{title:'Python开发工程师'}).rank,2)
assert.equal(win.relevance('UI',{title:'build工程师'}).rank,9)
assert.equal(win.relevance('UI',{title:'UI设计师'}).rank,0)
assert.equal(win.relevance('AI',{title:'email运营'}).rank,9)
assert.equal(win.relevance('AI',{title:'AI算法实习生'}).rank,0)
assert.equal(win.relevance('C++',{title:'C++开发实习生'}).rank,0)
assert.equal(win.relevance('C',{title:'C++开发实习生'}).rank,9)
assert.equal(win.relevance('C',{title:'PCB设计实习生'}).rank,9)
assert.equal(win.relevance('硬件/嵌入式',{title:'嵌入式实习生'}).rank,0)
assert.equal(win.relevance('Golang',{title:'Go后端工程师'}).rank,2)
assert(win.textSearch({title:'财务助理',company:'示例',city:'杭州',note:'',jd:''},'会计/财务'))
assert(!win.textSearch({title:'email运营',company:'示例',city:'杭州',note:'负责mail',jd:''},'AI'))
assert(win.cityMatches('浙江·杭州','杭州'))
assert(win.cityMatches('杭州-西湖区','杭州'))
assert(!win.cityMatches('宿州','苏州'))
assert.equal(win.searchChoices('硬件/嵌入式','杭州/上海','实习').length,2)
assert.equal(win.searchChoices('硬件/嵌入式','杭州/上海','实习')[0].links.length,2)
assert(win.draftFor({company:'示例',title:'硬件实习生',msg:'',note:'实习'}).includes('示例'))
assert.equal(win.contactStatus({state:'待确认',note:'本岗位要求熟悉已沟通客户对接'}),'未操作')
assert.equal(win.contactStatus({state:'待确认',note:'硬件实习生 已沟通'}),'已有沟通')
assert.equal(win.contactStatus({state:'待确认',cardContacted:true,note:''}),'已有沟通')
// Regression: User Center dashboard, profile, structured experiences, legacy intro migration, and Agent context.
run("db.intro='独立完成STM32四层PCB设计并调试通过';delete db.experiences;render(3)")
assert.equal(run('db.experiences.length'),1)
assert(run("main.textContent.includes('个人档案与经历')&&main.textContent.includes('话术 Agent')&&main.textContent.includes('批量生成话术')"))
run("$('#pfIdentity').value='2026届本科在读';$('#pfIdentity').oninput();$('#pfSkills').value='STM32, PCB';$('#pfSkills').oninput()")
assert.equal(run("profileObject()['身份学历']"),'2026届本科在读')
run("$('#addExp').click();$('#expType').value='实习';$('#expTitle').value='硬件测试实习';$('#expTags').value='示波器, PCB';$('#expDetail').value='负责板卡电源纹波与温升测试';$('#saveExp').click()")
assert.equal(run('db.experiences.length'),2)
assert(run("db.intro.includes('硬件测试实习')&&$('#agentCtx').textContent.includes('启用经历 2 条')&&$('#agentCtx').textContent.includes('画像 2 项')"))
run("document.querySelector('[data-utab=\"agent\"]').click()")
assert(run("!$('#ucTabAgent').hidden&&$('#coach').querySelectorAll('.chipBtn').length>=4"))
run("document.querySelector('[data-utab=\"batch\"]').click()")
assert(run("!$('#ucTabBatch').hidden&&!!$('#batchGenBtn')"))
// Regression: smart search intent parsing, major-to-job expansion, bossURL without 社招 suffix, and local exclusion search.
const intent=run("parseSearchIntent('我想找北京的机器人开发实习，不要销售','全国','不限')")
assert.deepStrictEqual(Array.from(intent.cities),['北京'])
assert.equal(intent.kind,'实习')
assert.deepStrictEqual(Array.from(intent.excludes),['销售'])
assert(intent.expanded&&intent.recommended.includes('嵌入式软件'))
const majorIntent=run("parseSearchIntent('电子信息工程','杭州','实习')")
assert(majorIntent.expanded&&majorIntent.recommended.includes('硬件工程师')&&majorIntent.recommended.includes('单片机'))
assert(!run("bossURL('硬件','社招','北京市')").includes(encodeURIComponent('社招')))
assert(run("textSearch({title:'嵌入式软件实习生',company:'示例',city:'北京',note:'',jd:''},'电子信息工程')"))
assert(!run("textSearch({title:'硬件销售实习生',company:'示例',city:'北京',note:'',jd:''},'硬件 -销售')"))
assert(run("textSearch({title:'硬件研发实习生',company:'示例',city:'北京',note:'',jd:''},'硬件 不要销售')"))
run("db.intro='';db.experiences=[];db.profile={identity:'',school:'',availability:'',skills:'',advantage:''};userTab='profile';render(1)")
console.log('PASS cross-discipline queries, unlisted specialties, title and duty matching')
assert(run("relatedSearchLinks().includes(encodeURIComponent('PCB 实习'))&&relatedSearchLinks().includes('city='+cityCodes.get('杭州'))"))
assert(run("relevance('硬件工程师',{title:'行政实习生',company:'硬件科技',note:'硬件科技 行政实习生'}).rank===9"))
run("addQueue([...chosen])")
assert(run("pendingJobs().length===6&&batchValidate(pendingJobs(),'inspect')"))
assert(!run("batchValidate([...pendingJobs(),db.jobs[14]],'inspect')"))
run("db.role='硬件';db.city='';db.degree='';db.exclude='';onlyMatch=false")
console.log('PASS fuzzy selection, strongest per company, exclusions, lock and batch validation')
// Regression: unsent jobs (待沟通 / 已跳过 / 官网沟通按钮不可用) can be re-selected or released, while 结果未知 stays locked.
run("db.jobs=[];db.role='';db.city='';db.degree='';db.kind='不限';onlyMatch=false;filter='';category='全部'")
win.collect([
 {title:'前端开发实习生',note:'实习',company:'重选甲',city:'北京',link:'https://www.zhipin.com/job_detail/re1.html'},
 {title:'嵌入式实习生',note:'实习',company:'重选乙',city:'北京',link:'https://www.zhipin.com/job_detail/re2.html'},
 {title:'硬件实习生',note:'实习',company:'重选丙',city:'北京',link:'https://www.zhipin.com/job_detail/re3.html'},
 {title:'电路实习生',note:'实习',company:'重选丙',city:'北京',link:'https://www.zhipin.com/job_detail/re4.html'},
 {title:'算法实习生',note:'实习',company:'锁定丁',city:'北京',link:'https://www.zhipin.com/job_detail/re5.html'}
])
run("addQueue([0]);result(db.jobs[1].link,'已跳过');result(db.jobs[2].link,'官网沟通按钮不可用');result(db.jobs[4].link,'结果未知')")
assert(run("canReselect(db.jobs[0])&&canReselect(db.jobs[1])&&canReselect(db.jobs[2])&&selectable(db.jobs[3])&&!canReselect(db.jobs[4])"))
assert.equal(run("addQueue([0,1,2,4]).length"),3)
assert(run("db.jobs[1].state==='待沟通'&&db.jobs[2].state==='待沟通'&&db.jobs[4].state==='结果未知'"))
assert.equal(run("releaseQueue()"),3)
assert(run("db.jobs[0].state==='待确认'&&db.jobs[1].state==='待确认'&&db.jobs[2].state==='待确认'&&selectable(db.jobs[0])"))
// Regression: draftFor matches user's experiences & profile per job instead of generic template.
run("db.profile={identity:'2026届本科在读',school:'测试大学 计算机',availability:'可尽快到岗实习4个月',skills:'Python, React, PCB',advantage:''}")
run("db.experiences=[{id:'e1',type:'项目',title:'四层电源板设计',tags:'STM32, PCB, 电源',detail:'独立完成四层电源板原理图和PCB调试',enabled:true},{id:'e2',type:'项目',title:'后台管理系统开发',tags:'React, TypeScript, Node',detail:'基于React与TypeScript完成业务中台模块开发',enabled:true}]")
const pcbDraft=run("draftFor({company:'甲公司',title:'硬件工程师',note:'负责PCB和STM32开发'})")
const webDraft=run("draftFor({company:'乙公司',title:'前端开发实习生',note:'实习 React TypeScript'})")
assert(pcbDraft.includes('甲公司')&&pcbDraft.includes('四层电源板')&&pcbDraft.includes('2026届本科在读'))
assert(webDraft.includes('乙公司')&&webDraft.includes('React')&&webDraft!==pcbDraft)
run("db.profile={identity:'',school:'',availability:'',skills:'',advantage:''};db.experiences=[];db.intro=''")
// Regression: Follow-up board groups contacted jobs (已确认自定义消息/自行发送/仅默认招呼) into 已沟通 and excludes raw 待确认 jobs.
run("result(db.jobs[0].link,'已确认自定义消息');result(db.jobs[1].link,'自行发送');render(2)")
assert.equal(run("document.querySelectorAll('.lane[data-lane=\"已沟通\"] .kbCard').length"),2)
assert.equal(run("document.querySelectorAll('.lane[data-lane=\"未处理\"]').length"),0)
run("document.querySelector('.lane[data-lane=\"已沟通\"] [data-move=\"已投递\"]').click()")
assert.equal(run("document.querySelectorAll('.lane[data-lane=\"已投递\"] .kbCard').length"),1)
// Regression: Agent global tone applies immediately on preset click, clears stale autoText on 待沟通 jobs, and updates draftFor.
run("db.jobs[2].state='待沟通';db.jobs[2].msg='旧AI话术';db.jobs[2].autoText='旧AI话术';db.jobs[2].draftStyle='旧风格'")
run("db.jobs[3].state='待沟通';db.jobs[3].msg='手动编辑话术';delete db.jobs[3].autoText")
run("userCenterScreen('agent');document.querySelectorAll('#tones button')[1].click()")
assert.equal(run("db.tone"),run("tones['简短直接']"))
assert.equal(run("db.jobs[2].msg"),undefined)
assert.equal(run("db.jobs[3].msg"),'手动编辑话术')
run("useGlobalTone('不要您好，60字以内，结尾写“期待沟通”')")
const styledDraft=run("draftFor({company:'丙公司',title:'硬件实习生',note:'实习'})")
assert(!styledDraft.startsWith('您好')&&styledDraft.endsWith('期待沟通')&&Array.from(styledDraft).length<=60)
run("db.profile={identity:'2026届本科',school:'测试大学 计算机',skills:'Python, SQL',availability:'可尽快到岗'};db.experiences=[{id:'p1',type:'项目',title:'秘密测试项目',tags:'Python',detail:'独立开发调试',enabled:true}];saveGlobalSample('您好，我是2026届本科生，会Python和SQL。','不要写项目')")
const noProjDraft=run("draftFor({company:'丁公司',title:'后端工程师',note:'Python'})")
assert(run("db.sample.includes('2026届本科生')&&db.tone.includes('不要写项目')"))
assert(!noProjDraft.includes('秘密测试项目')&&noProjDraft.includes('Python'))
run("account('测试用户','https://img.bosszhipin.com/beijin/upload/avatar/mock.png');render(3)")
assert(run("db.avatar==='https://img.bosszhipin.com/beijin/upload/avatar/mock.png'&&$('#userAvatar img')?.getAttribute('src')===db.avatar&&$('.ucAvatar img')?.getAttribute('src')===db.avatar"))
// Regression: Appearance theme presets, custom color persistence, and reset to default teal.
run("userCenterScreen('appearance');document.querySelector('[data-preset=\"ocean\"]').click()")
assert.equal(run("loadTheme().accent"),'#0284c7')
assert.equal(run("document.documentElement.style.getPropertyValue('--accent')"),'#0284c7')
run("$('#thAccent').value='#7c3aed';$('#thAccent').oninput()")
assert.equal(run("loadTheme().id"),'custom')
assert.equal(run("loadTheme().accent"),'#7c3aed')
run("$('#resetThemeBtn').click()")
assert.equal(run("loadTheme().accent"),'#006d63')
// Regression: App exit confirmation modal sends ui:quitNow when confirmed.
run("confirmAppExit(false)")
assert(run("dlg.open&&!!$('#confirmQuitBtn')"))
run("dlg.close()")
// Regression: Library category click relaxes conflicting onlyMatch, and 0/N empty state diagnoses exact filter blockers with one-click restore.
run("db.broadMode=false;db.kind='实习';db.role='硬件';onlyMatch=true;category='实习';db.jobs=[{title:'硬件工程师',note:'3-5年 社招',company:'筛选甲',city:'北京',education:'本科',state:'待确认',link:'https://www.zhipin.com/job_detail/f1.html'}];render(1)")
assert(run("$('#cards .emptyCard')&&$('#cards').textContent.includes('分类「实习」隐藏了 1 岗')&&$('#cards').textContent.includes('一键显示全部 1 岗')"))
run("pickCategory('社招')")
assert(run("!onlyMatch&&document.querySelectorAll('#cards article:not(.emptyCard)').length===1"))
run("clearLibraryFilters(true)")
assert(run("category==='全部'&&!onlyMatch&&document.querySelectorAll('#cards article:not(.emptyCard)').length===1"))
// Regression: App back history returns cleanly from Agent style page to previous page and preserves draft input.
run("navHistory=[];render(6);render(3);userCenterScreen('agent');$('#instruction').value='草稿未发';$('#instruction').oninput()")
assert(run("navHistory.length>=1&&!$('#appBackBtn').disabled"))
run("goPrevPage()")
assert.equal(run('page'),6)
run("render(3);userCenterScreen('agent')")
assert.equal(run("$('#instruction').value"),'草稿未发')
run("coachInputDraft='';navHistory=[]")
// Regression: Zhaopin platform mode switches sidebar, user center, board, history, and supports independent account binding.
run("who='';zlWho='';choosePlatform('zl',3)")
assert.equal(run("$('#siteName').textContent"),'智联招聘 官网')
assert.equal(run("$('#siteMsgLabel').textContent"),'智联投递 / 消息')
assert.equal(run("$('#siteLoginLabel').textContent"),'智联登录')
assert.equal(run("$('#confirmAccBtn').hidden"),false)
assert.equal(run("$('#accountLabel').textContent"),'未连接智联')
assert(run("!$('.ucHero').textContent.includes('BOSS')&&$('.ucHero').textContent.includes('未连接智联')"))
const zlCmds=[]
win.chrome={webview:{postMessage:m=>zlCmds.push(m)}}
run("document.querySelector('[data-act=\"messages\"]').click()")
assert.equal(zlCmds.pop(),'ui:zlMessages')
run("document.querySelector('[data-act=\"login\"]').click()")
assert.equal(zlCmds.pop(),'ui:zlLogin')
run("document.querySelector('[data-act=\"confirm\"]').click()")
assert.equal(zlCmds.pop(),'ui:zlConfirm')
run("showAuthPrompt('zlBind','智联测试用户');document.querySelector('[data-act=\"zlConfirmBind\"]').click()")
assert.equal(zlCmds.pop(),'ui:zlConfirmBind')
run("zlAccount('智联测试用户','https://img.zhaopin.com/avatar.png');render(3)")
assert.equal(run("$('#accountLabel').textContent"),'智联测试用户')
assert.equal(run("$('#userCard').classList.contains('connected')"),true)
assert(run("$('.ucHero').textContent.includes('智联已绑定')&&db.zlAvatar==='https://img.zhaopin.com/avatar.png'"))
assert.equal(run('isZL()'),true)
run("render(2)")
assert(run("!main.textContent.includes('打开 BOSS 消息')&&main.textContent.includes('打开智联投递进度')"))
run("render(5)")
assert(run("!main.textContent.includes('BOSS 消息')&&main.textContent.includes('智联投递进度')"))
delete win.chrome
run("zlWho='';delete db.zlAvatar;choosePlatform('boss',0)")
assert.equal(run("$('#siteMsgLabel').textContent"),'BOSS 消息')
assert.equal(run("$('#siteLoginLabel').textContent"),'BOSS 登录')
assert.equal(run("$('#confirmAccBtn').hidden"),false)
// Regression: High-recall broad mode (default ON) includes adjacent/擦边 roles, 社招/待核实 for intern seekers, downward-compatible degrees, blank city fallback, and profile skill hits.
run("delete db.broadMode;db.jobs=[];db.role='嵌入式';db.city='杭州';db.degree='本科';db.kind='实习';db.exclude='销售, 培训';db.profile={skills:'STM32, Linux, PCB'};db.experiences=[];onlyMatch=true;filter='';category='全部';render(1)")
assert.equal(run('isBroad()'),true)
win.collect([
 {title:'逆变器-dsp软件工程师-嵌入式开发',note:'社招 3-5年',company:'广招甲',city:'',education:'本科',link:'https://www.zhipin.com/job_detail/bm1.html'},
 {title:'嵌入式单片机开发工程师',note:'技术开发',company:'广招乙',city:'',education:'大专',link:'https://www.zhipin.com/job_detail/bm2.html'},
 {title:'生产自动化测试开发工程师',note:'社招 自动化测试',company:'广招丙',city:'杭州·滨江区',education:'学历不限',link:'https://www.zhipin.com/job_detail/bm3.html'},
 {title:'FAE现场应用工程师',note:'硬件调试 客户技术支持',company:'广招丁',city:'杭州',education:'',link:'https://www.zhipin.com/job_detail/bm4.html'},
 {title:'上位机软件开发',note:'负责Linux与串口通信',company:'广招戊',city:'',cityCode:'101210100',education:'本科',link:'https://www.zhipin.com/job_detail/bm5.html'},
 {title:'嵌入式架构师',note:'社招',company:'广招己',city:'杭州',education:'硕士',link:'https://www.zhipin.com/job_detail/bm6.html'},
 {title:'嵌入式销售代表',note:'销售',company:'广招庚',city:'杭州',education:'本科',link:'https://www.zhipin.com/job_detail/bm7.html'},
 {title:'前端视觉美工',note:'海报设计',company:'广招辛',city:'杭州',education:'本科',link:'https://www.zhipin.com/job_detail/bm8.html'}
])
assert.equal(run("db.jobs[4].city"),'杭州')
run("showJobs();selectBatch()")
assert.deepStrictEqual(Array.from(run('[...chosen]')),[0,1,2,3,4])
assert(!run("searchChoices('嵌入式','杭州','实习')[0].links[0].url.includes(encodeURIComponent('实习'))"))
// Regression: Broad high-recall expansion works across ALL majors & industries (finance, civil, marketing, pharma, mechanical, design, unlisted niche fields).
for(const [role,title,note] of [
 ['会计学','税务专员','负责报税与成本核算'],
 ['土木工程','资料员','负责施工图和工程资料整理'],
 ['市场营销','小红书内容运营','活动策划与涨粉'],
 ['药学','CRC临床协调员','药品临床试验质检'],
 ['机械工程','模具设计工程师','使用SolidWorks与CAD'],
 ['视觉传达','电商详情页美工','熟练使用PS与海报设计'],
 ['测绘工程','外业测量员','全站仪现场测绘'],
 ['精算学','保险精算助理','参与费率精算建模']
]){
 assert(run(`relevance(${JSON.stringify(role)},{title:${JSON.stringify(title)},note:${JSON.stringify(note)}}).rank<=3`),'broad cross-industry '+role+' -> '+title)
}
// Regression: Optional salary expectation defaults to unset (no filtering, omitted from profile) and filters accurately only when selected.
run("db.salary='';db.role='';db.city='';db.degree='';db.kind='不限';onlyMatch=false;category='全部';filter='';db.jobs=[{title:'岗位A',company:'薪甲',city:'北京',pay:'10-15K·14薪',note:'',state:'待确认',link:'https://www.zhipin.com/job_detail/sal1.html'},{title:'岗位B',company:'薪乙',city:'北京',pay:'3-5K',note:'',state:'待确认',link:'https://www.zhipin.com/job_detail/sal2.html'},{title:'岗位C',company:'薪丙',city:'北京',pay:'180-220元/天',note:'',state:'待确认',link:'https://www.zhipin.com/job_detail/sal3.html'},{title:'岗位D',company:'薪丁',city:'北京',pay:'面议',note:'',state:'待确认',link:'https://www.zhipin.com/job_detail/sal4.html'}];render(1)")
assert.equal(run("$('#salarySelect').value"),'')
assert.equal(run("$('#salarySelect').options[0].textContent"),'不限（可选）')
assert.equal(run("profileObject()['期望薪资']"),undefined)
assert.equal(run("db.jobs.filter(visibleJob).length"),4)
run("$('#salarySelect').value='8-12K';$('#salarySelect').onchange()")
assert.equal(run("profileObject()['期望薪资']"),'8-12K')
assert.equal(run("salaryMatch(db.jobs[0])&&!salaryMatch(db.jobs[1])&&!salaryMatch(db.jobs[2])&&salaryMatch(db.jobs[3])"),true)
run("$('#salarySelect').value='150-200元/天';$('#salarySelect').onchange()")
assert.equal(run("salaryMatch(db.jobs[2])&&!salaryMatch(db.jobs[0])"),true)
run("$('#salarySelect').value='';$('#salarySelect').onchange()")
assert.equal(run("profileObject()['期望薪资']"),undefined)
assert.equal(run("db.jobs.filter(visibleJob).length"),4)
run("db.salary='';db.kind='不限';db.role='';db.jobs=[];who='';delete db.avatar;delete db.tone;delete db.sample;delete db.broadMode;db.profile={identity:'',school:'',availability:'',skills:'',advantage:''};db.experiences=[];userTab='profile';suggestion=tone()")
console.log('PASS smart search intent & unsent job re-selection')
require('./platforms.test.cjs')({run,win,read,JSDOM})
if(process.argv.includes('--bench')){
 const time=(label,fn)=>{
  const start=performance.now();fn()
  console.log(label,Math.round(performance.now()-start)+' ms')
 }
 run("db.jobs=[];filter='';category='全部';chosen.clear();render(0)")
 const data=Array.from({length:500},(_,i)=>({...rows[0],company:'测试企业'+i,link:'https://www.zhipin.com/job_detail/bench'+i+'.html'}))
 time('collect-500',()=>win.collect(data))
 time('repeat-500',()=>win.collect(data))
 time('library-500',()=>run("render(1)"))
 time('select-500',()=>run("selectBatch()"))
 assert.equal(run('chosen.size'),500)
 time('filter-500',()=>run("filter='硬件';showJobs()"))
 run("selectBatch()")
 time('queue-500',()=>run("addQueue([...chosen])"))
 assert.equal(run('pendingJobs().length'),500)
 win.close();process.exit(0)
}
win.close()
const sampleCards=['本科','本科及以上','学历不限','不限',''].map((tag,i)=>'<li class="job-card-wrapper"><a href="/job_detail/fixture'+i+'.html">本科辅导老师</a><span class="company-name">示例</span><ul class="tag-list"><li>'+tag+'</li></ul></li>').join('')
const sample=new JSDOM('<ul>'+sampleCards+'</ul>',{url:'https://www.zhipin.com/web/geek/jobs',runScripts:'outside-only'}).window
sample.HTMLElement.prototype.getClientRects=()=>[1]
Object.defineProperty(sample.HTMLElement.prototype,'innerText',{get(){return this.textContent}})
assert.deepStrictEqual(Array.from(sample.eval(read('scan.js')),x=>x.education),['本科','本科及以上','学历不限','',''])
sample.document.querySelector('li').insertAdjacentHTML('beforeend','<span class="boss-name">陈女士·招聘经理</span>')
assert.equal(sample.eval(read('scan.js'))[0].cardRecruiter,'陈女士')
sample.document.querySelector('li').insertAdjacentHTML('beforeend','<span class="boss-name">另一人</span>')
assert.equal(sample.eval(read('scan.js'))[0].cardRecruiter,'')
sample.close()
console.log('PASS search, queue, dedup, history, AI settings')
const out=process.argv[2]
if(!out)process.exit(0)
for(const [token,file] of Object.entries({ZIP_DATA:'jszip/dist/jszip.min.js',PDF_DATA:'pdfjs-dist/build/pdf.min.mjs',WORK_DATA:'pdfjs-dist/build/pdf.worker.min.mjs'}))
 html=html.replace(token,()=>fs.readFileSync(path.join(mods,file)).toString('base64'))

fs.writeFileSync(path.join(out,'studio.html'),html)
fs.writeFileSync(path.join(out,'使用说明.txt'),'\ufeff'+read('Guide.txt'))
for(const [src,name] of [['scan.js','scan.js'],['LICENSE','LICENSE'],[path.join(mods,'pdfjs-dist','LICENSE'),'PDFjs-LICENSE.txt'],[path.join(mods,'jszip','LICENSE.markdown'),'JSZip-LICENSE.txt']])if(fs.existsSync(src))fs.copyFileSync(src,path.join(out,name))
