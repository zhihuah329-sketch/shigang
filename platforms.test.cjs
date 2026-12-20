const assert=require('assert')
module.exports=({run,win,read,JSDOM})=>{
 const web=new JSDOM(`<article><a href="/jobdetail/CC123J456.htm?ref=one" class="jobinfo__name">硬件工程师</a>
 <span class="companyinfo__name">示例公司</span><span class="jobinfo__salary">8千-1万</span>
 <div class="jobinfo__other-info-item"><span>北京·朝阳区</span></div>
 <div class="jobinfo__other-info-item">本科</div>
 <a href="https://jobs.zhaopin.com/CC123J456.html">详情</a></article>
 <article><a href="https://evil.example/jobdetail/CC1.htm">无效</a><span class="company-name">不收录</span></article>`,
 {url:'https://www.zhaopin.com/sou/jl530/',runScripts:'outside-only'}).window
 web.HTMLElement.prototype.getClientRects=()=>[1]
 Object.defineProperty(web.HTMLElement.prototype,'innerText',{get(){return this.textContent}})
 const rows=web.eval(read('scan.js'))
 assert.equal(rows.length,1)
 const j=rows[0]
 assert.equal(j.link,'https://www.zhaopin.com/jobdetail/CC123J456.htm')
 assert.equal(j.company,'示例公司')
 assert.equal(j.education,'本科')
 assert.equal(j.city,'北京·朝阳区')
 assert.equal(j.pay,'8千-1万')
 web.document.title='Security Verification'
 assert(web.eval(read('scan.js')).hint.includes('验证'))
 web.close()
 run("db.city='';db.exclude='';db.degree='';filter='';category='全部';onlyMatch=false;render(0);welcome();$('#openZL').click()")
 assert(run("isZL()&&!dlg.open&&$('#searchNow').textContent.includes('智联')"))
 assert.equal(run("searchURL('java','不限','北京市')"),'https://www.zhaopin.com/sou/jl530/kw01L00O80EO062/')
 assert.equal(run("parseSearchIntent('全国 C++ 开发工程师 实习').phrases[0]"),'C++ 开发工程师')
 assert.equal(run("parseSearchIntent('全国 C++ 开发工程师 实习','北京').cities[0]"),'全国')
 assert(run("needsCityChoice('未知市')&&searchURL('测试','实习','未知市').includes('jl489')"))
 run("$('#searchTerm').value='北京 电子信息工程 实习，不要销售';findBoss()")
 assert(run("$('#smartSearchBody a').textContent.includes('电子信息工程')&&$('#smartSearchBody a').href.includes('jl530')"))
 run("$('#syncIntent').click();dlg.close()")
 assert.equal(run("db.role"),'电子信息工程')
 run("db.role=db.city=db.exclude='';db.kind='不限';category='全部';render(1)")
 win.collectPage(rows,'boss')
 assert.equal(run('db.jobs.length'),0)
 win.collectPage(rows,'zl')
 win.collectPage(rows,'zl')
 win.collect([{...j,link:'https://www.zhipin.com/job_detail/bossJob.html'}])
 assert(run("db.jobs.length===2&&$('#cards').children.length===1&&$('#quickApply')&&$('#cards [data-job]')"))
 assert(run("selectBatch();chosen.size===1&&!batchLocal(db.jobs[0],'inspect')"))
 run("zlAdd([...chosen])")
 assert(run("zlPending().length===1&&!pendingJobs().length&&zlValidate([db.jobs[0]])&&!zlValidate([db.jobs[1]])"))
 assert(run("zlLocal(db.jobs[0],'reserve')&&!zlLocal(db.jobs[0],'reserve')&&JSON.parse(localStorage.studio).jobs[0].state==='结果未知'"))
 assert(run("zlLocal(db.jobs[0],'release')&&db.jobs[0].state==='待投递'"))
 assert(run("zlLocal(db.jobs[0],'reserve')&&zlLocal(db.jobs[0],'receipt')&&countedSubmission(db.jobs[0])&&!zlLocal(db.jobs[0],'reserve')"))
 run("render(1)")
 const page=new JSDOM('<header><span class="user-name">测试用户</span></header><h1>硬件工程师</h1><a class="company-name">示例公司</a><button>立即投递</button>',{url:j.link,runScripts:'outside-only',pretendToBeVisual:true}).window
 const doc=page.document,button=doc.querySelector('button')
 page.HTMLElement.prototype.getClientRects=()=>[1]
 Object.defineProperty(page.HTMLElement.prototype,'innerText',{get(){return this.textContent}})
 Object.defineProperty(doc,'readyState',{get(){return 'complete'}})
 doc.elementFromPoint=()=>button
 const action=page.eval(read('zl-action.js'))
 let clicks=0
 button.onclick=()=>clicks++
 assert.equal(action(j,'inspect',''),'就绪|测试用户')
 doc.title='Security Verification'
 assert.equal(action(j,'click','测试用户'),'请完成官网验证')
 doc.title=''
 assert.equal(action(j,'click','另一个人'),'智联账号已变化或无法核对')
 assert(action({...j,company:'错误企业'},'click','测试用户').includes('公司名称未匹配'))
 assert(action({...j,title:'其他岗位'},'click','测试用户').includes('职位名称未匹配'))
 doc.body.append(button.cloneNode(true))
 assert(action(j,'click','测试用户').includes('不唯一'))
 doc.body.lastChild.remove()
 assert.equal(clicks,0)
 assert.equal(action(j,'click','测试用户'),'已点击')
 assert(action(j,'receipt','测试用户').includes('未看到投递成功回执'))
 doc.body.insertAdjacentHTML('beforeend','<div role="dialog">确认投递</div>')
 assert.equal(action(j,'receipt','测试用户'),'请在官网核对简历并完成投递')
 doc.body.lastChild.remove()
 doc.title='安全验证'
 assert.equal(action(j,'receipt','测试用户'),'请完成官网验证')
 doc.title=''
 button.textContent='已投递'
 assert.equal(action(j,'receipt','测试用户'),'已投递')
 assert.equal(action(j,'click','测试用户'),'已投递')
 // Regression: Zhaopin post-apply popup "已向对方发送简历和打招呼语" and button changing to "继续沟通" must count as 已投递.
 button.textContent='立即投递'
 doc.body.insertAdjacentHTML('beforeend','<div class="a-popup"><div>已向对方发送简历和打招呼语</div><button>留在此页</button><button>继续沟通</button></div>')
 assert.equal(action(j,'receipt','测试用户'),'已投递')
 doc.body.lastChild.remove()
 button.textContent='继续沟通'
 assert.equal(action(j,'inspect','测试用户'),'已投递')
 assert.equal(clicks,1)
 page.close()
 console.log('PASS Zhaopin verification, identity, button uniqueness, single click and receipt locks')
 run("manualZL();const fz=$('#addZL');fz.elements.link.value='https://evil.example/jobdetail/F1.htm';fz.elements.company.value='公司二';fz.elements.title.value='测试员';fz.requestSubmit()")
 assert(run("dlg.open&&db.jobs.length===2"))
 run("$('#addZL').elements.link.value='https://jobs.zhaopin.com/CC45J1.html?from=test';$('#addZL').requestSubmit()")
 assert(run("!dlg.open&&db.jobs.length===3&&db.jobs[2].link==='https://www.zhaopin.com/jobdetail/CC45J1.htm'"))
 run("$('#searchTerm').value='C++';choosePlatform('boss')")
 assert(run("$('#searchTerm').value==='C++'&&$('#quickApply')&&$('#cards').children.length===1"))
 run("selectBatch();db.jobs=[];chosen.clear();render(0)")
 console.log('PASS Zhaopin scan, search, isolation, manual entry, and BOSS switch')
}
