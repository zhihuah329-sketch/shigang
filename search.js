// Public BOSS directory: https://www.zhipin.com/wapi/zpCommon/data/cityGroup.json
const cityCodes=new Map([['全国',100010000],...Object.entries(CITY_DIRECTORY)])
const cityNames=new Map([...cityCodes.keys()].map(name=>[name.replace(/市$/,''),name]))
const sortedCityKeys=[...cityNames.keys()].filter(k=>k&&k!=='全国'&&k.length>=2).sort((a,b)=>b.length-a.length)
function cityName(raw){
 const key=raw.trim().replace(/市$/,'')
 if(!key||key==='不限')return '全国'
 return cityNames.get(key)||raw.trim()
}
function cityChoices(value){
 const cities=[...new Set(String(value||'').split(/[,，、;；/／|\s]+/).map(cityName).filter(Boolean))]
 return cities.length?cities:['全国']
}
function cityMatches(place,c){
 if(c==='全国')return true
 const target=c.replace(/市$/,'')
 const parts=String(place||'').split(/[·\s,，\-/／]+/).map(s=>s.replace(/市$/,'')).filter(Boolean)
 return parts.includes(target)||(!cityCodes.has(c)&&String(place||'').includes(c))
}
function inCity(place){
 return cityChoices(db.city).some(c=>cityMatches(place,c))
}
function bossURL(q,kind,city=cityChoices(db.city)[0]){
 const code=cityCodes.get(cityName(city))
 if(!code)return ''
 const suffix=['实习','兼职'].includes(kind)&&!String(q||'').includes(kind)?kind:''
 const term=[q,suffix].filter(Boolean).join(' ')
 return 'https://www.zhipin.com/web/geek/jobs?query='+encodeURIComponent(term)+'&city='+code
}
const zlCities=new Map(Object.entries(ZHAOPIN_CITIES))
function isZL(){return db.platform==='zl'}
function platformName(){return isZL()?'智联招聘':'BOSS'}
function needsCityChoice(city){return isZL()&&!zlCities.has(cityName(city))}
// Zhaopin search paths use base32hex encoding of UTF-16BE code units.
function zlKeyword(term){
 const bits=term.split('').map(c=>c.charCodeAt(0).toString(2).padStart(16,'0')).join('')
 return (bits.match(/.{1,5}/g)||[]).map(v=>parseInt(v.padEnd(5,'0'),2).toString(32)).join('').toUpperCase()
}
function searchURL(q,kind,city){
 if(!isZL())return bossURL(q,kind,city)
 const term=[q,['实习','兼职'].includes(kind)&&!String(q||'').includes(kind)?kind:''].filter(Boolean).join(' ')
 return 'https://www.zhaopin.com/sou/jl'+(zlCities.get(cityName(city))||zlCities.get('全国'))+'/'+(term?'kw'+zlKeyword(term)+'/':'')
}
function searchChoices(role,places,kind){
 const qs=[...new Set(String(role||'').split(/[,，、;；/／|\n]+/).map(x=>x.trim()).filter(Boolean))]
 if(!qs.length)qs.push('')
 return cityChoices(places).map(city=>({city,links:qs.map(q=>({url:searchURL(q,kind,city),label:q||'全部职位'}))}))
}
function searchLinks(rows){
 return rows.map(({city,links})=>`<div class="row searchChoices"><b>${esc(city)}</b>${needsCityChoice(city)?'<small>先搜全国，请在智联选择城市</small>':''}${links[0].url?links.map(x=>`<a target="_blank" href="${esc(x.url)}" onclick="if(dlg.open)dlg.close()">${esc(x.label)} ↗</a>`).join(''):'<small>未识别城市，请填写所在城市全名，区县请在官网筛选。</small>'}</div>`).join('')
}
function expandQueryTerms(terms){
 const out=[],seen=new Set()
 const push=t=>{
  const s=String(t||'').trim(),k=compactSearch(s)
  if(!s||s.length<2||seen.has(k))return
  seen.add(k);out.push(s)
 }
 let expanded=false
 for(const raw of terms){
  const t=String(raw||'').trim()
  if(!t)continue
  const key=compactSearch(t)
  let hitMajor=false
  if(typeof majorMaps!=='undefined'){
   for(const [keys,targets] of majorMaps){
    const list=keys.split(' ')
    if(list.some(m=>compactSearch(m)===key||(key.length>=3&&includesTerm(key,m.toLowerCase())))){
     hitMajor=true;expanded=true
     targets.forEach(push)
    }
   }
  }
  if(!hitMajor)push(t)
  for(const p of rolePlan(t)){
   if(p.base&&p.base.length>=2&&p.base!==p.key)push(p.base)
   for(const g of p.groups){
    const before=out.length
    g.roles.slice(0,5).forEach(push)
    if(out.length>before)expanded=true
   }
  }
  if(hitMajor)push(t)
 }
 return {terms:out.slice(0,10),expanded}
}
function parseSearchIntent(raw,fallbackCity=db.city,fallbackKind=db.kind){
 let text=String(raw||'').trim()
 const cities=[],excludes=[]
 let kind=fallbackKind,degree='',hadMeta=false
 // Extract exclusion clauses like "不要销售、培训" or "-销售"
 text=text.replace(/(?:不要|排除|不考虑|别找|不招|剔除)\s*([^,，。；;\n]+)/g,(_,part)=>{
  hadMeta=true
  part.split(/[、/／|和与及\s]+/).map(s=>s.trim()).filter(Boolean).forEach(x=>excludes.push(x))
  return ' '
 }).replace(/(?:^|\s)-([\u3400-\u9fffA-Za-z0-9+#]+)/g,(_,w)=>{hadMeta=true;excludes.push(w);return ' '})
 const kindHit=text.match(/(实习生?|校招|校园招聘|应届生?|社招|社会招聘|兼职)/)
 if(kindHit){
  hadMeta=true
  const v=kindHit[1]
  kind=/实习/.test(v)?'实习':/校招|应届/.test(v)?'校招':/兼职/.test(v)?'兼职':'社招'
  text=text.replace(/(?:招|找|做)?(?:实习生?|校招|校园招聘|应届生?|社招|社会招聘|兼职)/g,' ')
 }
 const degHit=text.match(/(?:学历(?:要求)?[:：]?)?(大专|专科|本科|硕士|博士)/)
 if(degHit){hadMeta=true;degree=degHit[1]==='专科'?'大专':degHit[1];text=text.replace(degHit[0],' ')}
 for(const c of sortedCityKeys){
  if(text.includes(c)){
   cities.push(cityNames.get(c))
   text=text.replaceAll(c+'市',' ').replaceAll(c,' ')
   hadMeta=true
  }
 }
 if(text.includes('全国')){cities.push('全国');text=text.replaceAll('全国',' ');hadMeta=true}
 const cleaned=text.trim()
  .replace(/^(?:我想找|想找|帮我找|帮我搜|搜索|找一下|请问有没有|求推荐|意向是?)+/g,' ')
  .replace(/(?:相关的?|方向的?|专业的?|岗位|职位|的公司|都可以|优先|或者|以及|还有|^的|\s的)/g,' ')
  .trim()
 const terms=[...new Set(cleaned.split(/[,，、;；/／|\s\n]+/).map(s=>s.trim()).filter(s=>s&&!genericTitle.test(s)))]
 const phrases=cleaned.split(/[,，、;；/／|\n]+/).map(s=>s.trim().replace(/\s+/g,' ')).filter(Boolean)
 const expanded=expandQueryTerms(terms)
 const resolvedCities=cities.length?[...new Set(cities)]:cityChoices(fallbackCity)
 return {
  raw:String(raw||'').trim(),
  terms,
  phrases:[...new Set(phrases)],
  recommended:expanded.terms,
  cities:resolvedCities,
  kind,
  degree,
  excludes:[...new Set(excludes)],
  expanded:hadMeta||expanded.expanded||terms.length>1
 }
}
function profileSearchTerms(){
 const bag=[]
 if(db.profile?.skills)bag.push(...String(db.profile.skills).split(/[,，、;；/／|\s]+/))
 if(db.profile?.school)bag.push(...String(db.profile.school).split(/[·\s,，、/／-]+/))
 if(typeof enabledExperiences==='function'){
  for(const e of enabledExperiences()){
   if(e.tags)bag.push(...String(e.tags).split(/[,，、;；/／|\s]+/))
   if(e.title)bag.push(e.title)
  }
 }
 const cleaned=bag.map(s=>s.trim()).filter(s=>s.length>=2&&s.length<=16&&!/大学|学院|专业|年级|本科|硕士/.test(s))
 const {terms}=expandQueryTerms(cleaned.slice(0,10))
 return terms.slice(0,8)
}
function profileSkillHits(j){
 const skills=[]
 if(db.profile?.skills)skills.push(...String(db.profile.skills).split(/[,，、;；/／|\s]+/))
 if(typeof enabledExperiences==='function'){
  for(const e of enabledExperiences())if(e.tags)skills.push(...String(e.tags).split(/[,，、;；/／|\s]+/))
 }
 const uniq=[...new Set(skills.map(s=>s.trim()).filter(s=>s.length>=2))]
 if(!uniq.length)return []
 const hay=normalizeBoundary([j.title,j.note,j.jd].join(' '))
 return uniq.filter(s=>includesTerm(hay,s)).slice(0,4)
}
function findBoss(useSaved=false){
 const home=page===0&&!useSaved
 const rawRole=useSaved?db.role:$('#searchTerm')?.value.trim()||(home?$('#role').value:db.role)
 const rawKind=home?$('#kind').value:db.kind
 const rawCity=home?$('#city').value:db.city
 const parsed=parseSearchIntent(rawRole,rawCity,rawKind)
 const originals=parsed.phrases.length?parsed.phrases:(!parsed.expanded&&parsed.raw?[parsed.raw]:[''])
 const queries=[...new Set([...originals,...parsed.terms,...parsed.recommended])]
 if(!parsed.expanded&&parsed.cities.length===1&&queries.length===1){
  const url=searchURL(queries[0],parsed.kind,parsed.cities[0])
  if(url&&!needsCityChoice(parsed.cities[0]))return window.open(url,'_blank')
 }
 const profileTerms=profileSearchTerms().filter(t=>!queries.some(q=>compactSearch(q)===compactSearch(t))).slice(0,6)
 const originalRows=parsed.cities.map(city=>({city,links:originals.map(q=>({url:searchURL(q,parsed.kind,city),label:q||'全部职位'}))}))
 const extras=queries.slice(originals.length,originals.length+8)
 const primaryRows=parsed.cities.map(city=>({city,links:extras.map(q=>({url:searchURL(q,parsed.kind,city),label:q||'全部职位'}))}))
 const profileRows=profileTerms.length?parsed.cities.slice(0,2).map(city=>({city,links:profileTerms.map(q=>({url:searchURL(q,parsed.kind,city),label:q}))})):[]
 const directUrl=parsed.raw?searchURL(parsed.raw,parsed.kind,parsed.cities[0]):''
 modal(platformName()+' · 选择搜索词',`
  <p class=muted style="margin:-4px 0 10px">点击词条打开官网。学历、排除词等条件同步后在本地筛选。</p>
  <div class=row style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
   <span class="ucPill ok">城市：${esc(parsed.cities.join(' / '))}</span>
   <span class=ucPill>类型：${esc(parsed.kind)}</span>
   ${parsed.excludes.length?`<span class=ucPill>排除：${esc(parsed.excludes.join('、'))}</span>`:''}
   <button type=button id=syncIntent style="padding:4px 10px;font-size:12px">同步到求职意向</button>
   <button type=button id=aiExpandSearch class=on style="padding:4px 12px;font-size:12px">AI 按个人经历推荐词</button>
  </div>
  <div id=smartSearchBody>
   <b style="font-size:13px;color:var(--ink)">按输入的岗位搜索</b>
   ${searchLinks(originalRows)}
   ${extras.length?'<b>相关岗位词</b>'+searchLinks(primaryRows):''}
   ${profileRows.length?`<b style="display:block;margin-top:12px;font-size:13px;color:var(--ink)">结合你用户中心技能/经历的延伸词</b>${searchLinks(profileRows)}`:''}
  </div>
  <div id=aiSearchOut style="margin-top:10px"></div>
  ${directUrl&&parsed.raw!==queries[0]?`<div class=row style="margin-top:12px;padding-top:10px;border-top:1px solid #e6eef2"><small class=muted>要搜具体公司名？</small><a target="_blank" href="${esc(directUrl)}" onclick="dlg.close()" style="padding:5px 11px;font-size:12.5px">仍按原词「${esc(parsed.raw.slice(0,20))}」直搜 ↗</a></div>`:''}
 `)
 $('#syncIntent').onclick=()=>{
  if(parsed.phrases.length)db.role=parsed.phrases.join('，')
  if(parsed.cities.length)db.city=parsed.cities.join('，')
  db.kind=parsed.kind
  if(parsed.excludes.length)db.exclude=[...new Set([...words(db.exclude||''),...parsed.excludes])].join('，')
  if(parsed.degree)db.degree=parsed.degree
  save();$('#syncIntent').textContent='已同步到求职意向 ✓';$('#syncIntent').disabled=true
  if(page===0)render(0);else if(page===1)render(1)
 }
 $('#aiExpandSearch').onclick=async e=>{
  const btn=e.currentTarget,out=$('#aiSearchOut')
  btn.disabled=true;out.innerHTML='<small class=muted>AI 正在结合你的画像、经历与输入生成岗位搜索词…</small>'
  try{
   const recs=await recommendSearchTermsWithAI(parsed.raw||db.role)
   const rows=parsed.cities.slice(0,2).map(city=>({city,links:recs.map(r=>({url:searchURL(r.term,parsed.kind,city),label:r.term}))}))
   out.innerHTML='<b style="font-size:13px;color:var(--accent-ink)">AI 定制高匹配搜索词</b>'+searchLinks(rows)+'<div style="margin-top:6px">'+recs.map(r=>`<small style="display:block;color:var(--muted)">• <b>${esc(r.term)}</b>：${esc(r.reason)}</small>`).join('')+'</div>'
  }catch(err){out.innerHTML='<small style="color:#a84912">'+esc(err.message)+'</small>'}finally{btn.disabled=false}
 }
}
const normalizeBoundary=s=>String(s||'').normalize('NFKC').toLowerCase()
const compactSearch=s=>normalize(String(s||'')).replace(/[（）()·\-\/]/g,'')
const escapeRegExp=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const genericTitle=/^(工程师|助理|技术员|专员|实习生?|校招|研发|开发|岗位|专业|方向|应届生?|招聘)$/
const roleBase=s=>s.replace(/^(初级|中级|高级|资深|应届生?|校招|招聘)/,'')
 .replace(/(?:实习生?|工程师|技术员|管理员|助理|专员|岗位|方向|专业|应届生?|校招|研发|开发|师范类|相关|技术岗|工程岗|岗)+$/,'')
const roleKeyCache=new Map()
function includesTerm(text,term){
 const hay=normalizeBoundary(text),needle=normalizeBoundary(term).trim()
 if(!needle)return false
 if(needle==='java')return new RegExp('(?:^|[^a-z0-9])java(?=$|[^a-z0-9])').test(hay.replaceAll('javascript',' '))
 if(/^[a-z0-9+#.]{1,5}$/.test(needle)){
  return new RegExp('(?:^|[^a-z0-9])'+escapeRegExp(needle)+'(?=$|[^a-z0-9+#])').test(hay)
 }
 return compactSearch(hay).includes(compactSearch(needle))
}
function rolePlan(role){
 if(roleKeyCache.has(role))return roleKeyCache.get(role)
 const raw=String(role||'').split(/[,，、;；/／|\s\n]+/).map(compactSearch).filter(Boolean)
 const specific=raw.filter(q=>!genericTitle.test(q))
 const plan=(specific.length?specific:raw).map(key=>{
  const base=roleBase(key)
  const groups=[]
  let longest=0
  for(const group of directions){
   const length=Math.max(0,...group.roles.filter(t=>includesTerm(key,t.toLowerCase())).map(t=>t.length))
   if(!length||length<longest)continue
   if(length>longest){groups.length=0;longest=length}
   groups.push(group)
  }
  // Also match unfamiliar specialties by informative shared character pairs.
  const pairs=new Set()
  if(base.length>=4)for(let i=0;i<base.length-1;i++){
   const part=base.slice(i,i+2)
   if(/^[\u3400-\u9fff]{2}$/.test(part)&&!/^(技术|工程|设计|管理|开发|研究|应用|专业|助理|实习|岗位|方向|运营|业务|服务|工作|生产|相关|研发)$/.test(part))pairs.add(part)
  }
  return {key,base,groups,pairs:[...pairs]}
 })
 if(roleKeyCache.size>=64)roleKeyCache.delete(roleKeyCache.keys().next().value)
 roleKeyCache.set(role,plan)
 return plan
}
function relatedSearchLinks(){
 const plan=rolePlan(db.role),seen=new Set(plan.map(p=>p.key)),extras=[]
 function add(term){
  if(term.length<2||seen.has(compactSearch(term)))return
  seen.add(compactSearch(term));extras.push(term)
 }
 for(const p of plan)add(p.base)
 for(const p of plan)for(const group of p.groups)group.roles.slice(0,6).forEach(add)
 for(const t of profileSearchTerms())add(t)
 if(!extras.length)return ''
 return '<details><summary style="cursor:pointer">扩展搜索 · 更多相关与画像推荐职位</summary>'+searchLinks(searchChoices(extras.slice(0,12).join(','),db.city,db.kind))+'</details>'
}
function relevance(role,j){
 const plan=rolePlan(role)
 if(!plan.length)return {rank:0,label:''}
 const rawName=normalizeBoundary(j.title)
 const name=compactSearch(j.title)
 const rawDesc=normalizeBoundary(String(j.note||'').replaceAll(j.company||'','').replaceAll(j.title||'','')+' '+(j.jd||''))
 const description=compactSearch(rawDesc)
 const indirect=/销售|营销|业务员|售前|售后|客服|采购|商务|招聘顾问|普工|操作工|仓管|培训讲师/
 let best={rank:9,label:'职位关键词不符'}
 function offer(rank,label){
  if(rank<best.rank)best={rank,label}
 }
 for(const {key,base,groups,pairs} of plan){
  const review=indirect.test(name)&&!indirect.test(key)&&!groups.some(g=>g.roles.some(t=>indirect.test(t)&&includesTerm(rawName,t.toLowerCase())))
  const direct=includesTerm(rawName,key)
  if(direct&&!review)return {rank:0,label:''}
  if(direct||(base.length>=2&&includesTerm(rawName,base)))offer(review?3:1,'相近职位 · '+(base||key))
  for(const group of groups){
   const near=group.roles.find(t=>includesTerm(rawName,t.toLowerCase()))
   if(near)offer(review?3:2,'相关方向 · '+near)
   const hits=group.skills.filter(t=>includesTerm(rawDesc,t.toLowerCase()))
   if(hits.length>=2&&!review)offer(2,'技能匹配 · '+hits.slice(0,2).join(' / '))
   const skill=hits[0]||group.roles.find(t=>includesTerm(rawDesc,t.toLowerCase()))
   if(skill)offer(3,'描述命中 · '+skill)
  }
  if(base.length>=2&&includesTerm(rawDesc,base)){
   const generic=/^(研发|技术|设计|管理|运营|业务|服务|工程|产品|项目|开发)$/.test(base)
   const duty=['负责','参与','从事','协助','承担'].some(verb=>description.includes(verb+base))
   offer(!review&&!generic&&duty?2:3,'描述命中 · '+base)
  }
  if(pairs.length){
   const shared=pairs.filter(t=>name.includes(t))
   if(shared.length>=2&&!review)offer(2,'核心词 · '+shared.slice(0,2).join(' / '))
   else if(shared.length&&(pairs.some(t=>description.includes(t))||shared[0]===base.slice(0,2)))offer(3,'部分匹配 · '+shared[0])
  }
 }
 return best
}
function textSearch(j,query){
 const rawQuery=String(query||'').trim()
 if(!rawQuery)return true
 const rawText=normalizeBoundary([j.company,j.city,j.title,j.note,j.jd,categoryOf(j)].join(' '))
 // Support inline exclusions like "硬件 不要销售" or "硬件 -培训"
 const excludes=[]
 const cleanedQuery=rawQuery.replace(/(?:不要|排除|不考虑)\s*([^,，。；;\s]+)/g,(_,w)=>{excludes.push(w);return ' '}).replace(/(?:^|\s)-([\u3400-\u9fffA-Za-z0-9+#]+)/g,(_,w)=>{excludes.push(w);return ' '})
 if(excludes.some(x=>includesTerm(rawText,x)))return false
 const parts=cleanedQuery.split(/[,，、;；/／|\n]+/).filter(p=>words(p).length)
 if(!parts.length)return true
 return parts.some(part=>words(part).every(t=>{
  if(/^(我想找|想找|相关|岗位|职位|工作|方向|专业)$/.test(t))return true
  const city=cityName(t)
  if(cityCodes.has(city))return cityMatches(j.city,city)
  if(includesTerm(rawText,t)||relevance(t,j).rank<9)return true
  const {terms}=expandQueryTerms([t])
  return terms.some(x=>x!==t&&relevance(x,j).rank<=2)
 }))
}
