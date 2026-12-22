const fs=require('fs'),path=require('path'),assert=require('assert')
const mods=fs.existsSync(path.join(__dirname,'node_modules','jsdom'))?path.join(__dirname,'node_modules'):path.join(__dirname,'..','kit','node_modules')
const {JSDOM}=require(path.join(mods,'jsdom'))
const job={company:'测试公司',title:'硬件实习生',msg:'您好，请问还招实习生吗？',link:'https://www.zhipin.com/job_detail/mock.html'}
const w=new JSDOM('<body></body>',{url:job.link,runScripts:'outside-only'}).window
w.HTMLElement.prototype.getClientRects=()=>[1]
Object.defineProperty(w.HTMLElement.prototype,'innerText',{get(){return this.textContent}})
const check=w.eval('('+require('fs').readFileSync('chat-send.js','utf8')+')')
const run=phase=>check(job,phase,'sample')
assert.match(run('prepare'),/^等待/)
const body=w.document.body
body.innerHTML='<div class="dialog-wrap"><div class="chat-dialog"><b>测试公司</b><b>硬件实习生</b><textarea></textarea><button disabled><span>发 送</span></button></div></div>'
let clicks=0
const b=body.querySelector('button'),field=body.querySelector('textarea')
b.onclick=()=>clicks++
assert.match(check({...job,company:'另一家公司'},'prepare','sample'),/未能核对/)
field.value='原有内容'
assert.match(run('prepare'),/已有草稿/)
assert.equal(field.value,'原有内容')
field.value=''
assert.match(run('prepare'),/已填写/)
assert.match(run('submit'),/不可用/)
b.disabled=false
assert.match(check(job,'submit','new'),/未发送/)
field.value='编辑过的内容'
assert.match(run('submit'),/未发送/)
assert.equal(clicks,0)
field.value=job.msg
assert.equal(run('submit'),'已提交自定义消息')
run('submit')
assert.equal(clicks,1)
assert.match(run('receipt'),/^等待/)
const own=w.document.createElement('div')
own.className='message-item me sending'
own.textContent=job.msg
b.parentNode.append(own)
assert.match(run('receipt'),/^等待/)
own.className='message-item me failed'
assert.match(run('receipt'),/失败/)
own.className='message-item me'
assert.equal(run('receipt'),'已确认自定义消息')
assert.match(check(job,'prepare','new'),/已有同文/)
assert.equal(clicks,1)
const greeting='Boss您好，我想进一步了解硬件实习生这个岗位。'
body.innerHTML='<div class="chat-dialog"><h3>李女士 测试公司·招聘经理</h3><ul><li>已发送'+greeting+'</li></ul><textarea></textarea><span>发送</span></div>'
job.recruiter='李女士'
assert.match(run('prepare'),/已填写/)
body.innerHTML='<div class="job-boss-info"><h2>王小明 刚刚活跃</h2></div><h1>硬件实习生</h1><div class="company-info"><a>测试公司</a></div><button>立即沟通</button>'
const action=w.eval('('+require('fs').readFileSync('action.js','utf8')+')')
assert.equal(action(job,false),'可沟通')
Object.defineProperty(w.document,'visibilityState',{value:'visible'})
let opens=0
body.querySelector('button').onclick=()=>opens++
body.querySelector('button').disabled=true
assert.equal(action(job,false),'等待：官网沟通按钮不可用')
body.querySelector('button').disabled=false
assert.equal(action(job,true),'已点击')
assert.equal(opens,1)
assert.equal(action({...job,company:'另一家'},false),'等待：公司名称未匹配')
assert.equal(action({...job,title:'另一职位'},false),'等待：职位名称未匹配')
const badge=body.querySelector('h2')
badge.textContent=''
assert.equal(action({...job,recruiter:''},false),'可沟通')
assert.equal(action({...job,recruiter:''},true),'已点击')
assert.equal(opens,2)
badge.textContent='王小明'
badge.insertAdjacentHTML('afterend','<h2>第二人</h2>')
assert.equal(action(job,false),'可沟通')
const extraButton=body.querySelector('button').cloneNode(true)
body.append(extraButton)
assert.match(action(job,true),/唯一沟通按钮/)
assert.equal(opens,2)
extraButton.remove()
badge.nextElementSibling.textContent='安全验证'
assert.equal(action(job,false),'登录、验证或岗位受限')
badge.nextElementSibling.remove()
body.innerHTML+='<div class="chat-dialog"><h3>王小明 测试公司·招聘者</h3><ul><li>已发送'+greeting+'</li></ul><textarea></textarea><span>发送</span></div>'
assert.match(run('prepare'),/已填写/)
body.querySelector('h3').textContent='另一人 其他公司·招聘者'
assert.match(check({...job,recruiter:'王小明'},'submit','sample'),/^等待/)
w.history.pushState({},'', '/web/geek/chat')
body.innerHTML='<div><span>李女士</span><span>测试公司</span><span>硬件实习生</span><ul><li>23:29送达'+greeting+'</li></ul><div id="chat-input" contenteditable="true"></div><button>发送</button></div>'
assert.equal(run('inspect'),'平台已沟通，话术待发')
assert.match(check({...job,company:'其他公司'},'prepare','sample'),/^等待/)
assert.equal(body.querySelector('#chat-input').textContent,'')
body.querySelector('span').remove()
assert.match(check({...job,recruiter:''},'prepare','sample'),/已填写/)
body.querySelector('ul').innerHTML+='<li>送达'+job.msg+'</li>'
assert.equal(run('inspect'),'已确认自定义消息')
assert.match(run('submit'),/已有同文/)
// Regression: JD/footer text must not trigger false-positive platform aborts.
w.history.pushState({},'', '/job_detail/mock.html')
body.innerHTML='<h1>硬件实习生<br><small>急聘</small></h1><div class="company-info"><a>测试公司</a></div><div class="job-sec-text">遇到发送失败或登录/注册问题请联系；项目涉及职位已关闭场景</div><footer>登录/注册 隐私政策</footer><button>立即沟通</button>'
assert.equal(action(job,false),'可沟通')
// Regression: custom button disabled class (.btn-disabled) must block click.
body.querySelector('button').className='btn-disabled'
assert.equal(action(job,false),'等待：官网沟通按钮不可用')
// Regression: BOSS detail page with "公司全称 · 招聘者职位" in .boss-info-attr and short brand name in .sider-company must match.
body.innerHTML='<h1>嵌入式软件工程师</h1><div class="sider-company"><a href="/gongsi/1.html">示例精密</a></div><div class="job-boss-info"><div class="boss-info-attr">示例精密电子有限公司 · 综合部经理</div></div><a class="btn-startchat">立即沟通</a>'
assert.equal(action({...job,title:'嵌入式软件工程师',company:'示例精密电子有限公司'},false),'可沟通')
assert.equal(action({...job,title:'嵌入式软件工程师',company:'其他无关有限公司'},false),'等待：公司名称未匹配')
// Regression: self-message containing 失败/重试/发送中 must still confirm receipt.
const tricky={...job,msg:'优化了重试机制，降低测试失败率，解决发送中断问题'}
body.innerHTML='<div class="chat-dialog"><b>测试公司</b><b>硬件实习生</b><textarea></textarea><button><span>发送</span></button></div>'
assert.match(check(tricky,'prepare','t1'),/已填写/)
assert.equal(check(tricky,'submit','t1'),'已提交自定义消息')
const trickyRow=w.document.createElement('div')
trickyRow.className='message-item me'
trickyRow.textContent=tricky.msg
body.querySelector('.chat-dialog').append(trickyRow)
assert.equal(check(tricky,'receipt','t1'),'已确认自定义消息')
// Regression: footer/JD error words in chat page must not abort, and status suffix works.
w.history.pushState({},'', '/web/geek/chat')
body.innerHTML='<div><span>测试公司</span><span>硬件实习生</span><ul><li>'+greeting+'已读</li></ul><div id="chat-input" contenteditable="true"></div><button>发送</button></div><footer>登录/注册</footer>'
assert.equal(check(job,'inspect','t2'),'平台已沟通，话术待发')
assert.match(check({...job,recruiter:''},'prepare','t2'),/已填写/)
// Regression: disabled send button with .btn-disabled must wait.
body.querySelector('button').className='btn-disabled'
assert.match(check({...job,recruiter:''},'submit','t2'),/不可用/)
// Regression: BOSS intermediate "已向BOSS发送消息" modal with [留在此页] [继续沟通] must click 继续沟通 once (even without dialog-wrap class).
w.history.pushState({},'', '/job_detail/mock.html')
body.innerHTML='<div class="custom-popup"><h3>已向BOSS发送消息</h3><p>Boss您好，我想进一步了解硬件实习生这...</p><p>如需修改打招呼内容，请在【消息通知-设置打招呼语】页面修改</p><button>留在此页</button><button id="goChat">继续沟通</button></div>'
let goClicks=0
body.querySelector('#goChat').onclick=()=>goClicks++
assert.equal(check(job,'prepare','t3'),'等待：已点击继续沟通，正在打开聊天窗口')
assert.equal(check(job,'prepare','t3'),'等待：已点击继续沟通，正在打开聊天窗口')
assert.equal(goClicks,1)
// Regression: old closed job in .friend-list on /web/geek/chat must not trigger false-positive abort.
w.history.pushState({},'', '/web/geek/chat')
body.innerHTML='<div class="friend-list"><div>旧公司 职位已关闭 无法沟通</div></div><div><div class="base-info">张女士 测试公司 · 招聘者</div><span>硬件实习生 150元/天</span><ul><li>23:29送达你好，自定义招呼语</li></ul><div id="chat-input" contenteditable="true"></div><button>发送</button></div>'
assert.match(check({...job,recruiter:''},'prepare','t4'),/已填写/)
// Regression: BOSS chat center showing short brand name (without 有限公司) in plain <span> and truncated title with prefix must still match safely, while unrelated companies still fail.
const shortJob={...job,company:'示例星河科技有限公司',title:'嵌入式软件工程师（Linux车载视觉方向）',recruiter:''}
body.innerHTML='<div class="chat-pane"><div class="top-bar"><span>张先生 示例星河科技 · HR</span></div><div class="pos-bar"><span>沟通职位：嵌入式软件工程师（Linux... 10-15K</span></div><ul><li>10:20送达Boss您好，我想进一步了解嵌入式软件工程师（Linux车载视觉方向）这个岗位。</li></ul><div id="chat-input" contenteditable="true"></div><button>发送</button></div>'
assert.match(check(shortJob,'prepare','t6'),/已填写/)
assert.match(check({...shortJob,company:'其他海豚科技有限公司'},'prepare','t7'),/未核对到对应公司和岗位/)
body.innerHTML='<div class="chat-pane"><div class="top-bar"><span>星河科技</span></div><div class="pos-bar"><span>嵌入式软件工程师（Linux车载视觉方向）</span></div><ul><li>10:20送达Boss您好，我想进一步了解嵌入式软件工程师（Linux车载视觉方向）这个岗位。</li></ul><div id="chat-input" contenteditable="true"></div><button>发送</button></div>'
assert.match(check(shortJob,'prepare','t8'),/已填写/)
assert.match(check({...shortJob,company:'示例科技有限公司'},'prepare','t9'),/未核对到对应公司和岗位/)
w.close()
console.log('PASS chat lifecycle')
