function download(name,text){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
const modURL=id=>URL.createObjectURL(new Blob([Uint8Array.from(atob($('#'+id).textContent),c=>c.charCodeAt(0))],{type:'text/javascript'}))
async function readCV(f){
 if(!f)return
 const out=$('#progress');out.textContent='本地解析中…'
 try{
  let text=''
  if(/\.pdf$/i.test(f.name)){
   const pdf=await import(modURL('pdf'));pdf.GlobalWorkerOptions.workerSrc=modURL('worker')
   const d=await pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise
   for(let i=1;i<=d.numPages;i++){const p=await d.getPage(i);text+=(await p.getTextContent()).items.map(x=>x.str+(x.hasEOL?'\n':'')).join('')+'\n'}
   await d.destroy()
  }else if(/\.docx$/i.test(f.name)){
   if(!window.JSZip)await new Promise((ok,no)=>{const s=document.createElement('script');s.src=modURL('zip');s.onload=ok;s.onerror=no;document.head.append(s)})
   const z=await JSZip.loadAsync(f),xml=await z.file('word/document.xml').async('string')
   text=Array.from(new DOMParser().parseFromString(xml,'application/xml').getElementsByTagNameNS('*','p'),p=>p.textContent).join('\n')
  }else text=await f.text()
  if(!text.trim())throw Error()
  $('#cv').value=text;out.textContent='已提取，请核对后保存。'
 }catch{out.textContent='未能提取文字，请使用新版 Edge 或直接粘贴简历内容。'}
}
