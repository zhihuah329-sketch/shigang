using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;

partial class Studio {
 bool zlBusy,zlPaused,zlContinue,zlApproved;
 string zlAccount;
 static bool ZlAddress(string url){
  Uri u;
  return Allowed(url)&&Uri.TryCreate(url,UriKind.Absolute,out u)&&(u.Host=="zhaopin.com"||u.Host.EndsWith(".zhaopin.com",StringComparison.Ordinal));
 }
 void ZlActive(){
  Require(!check&&!IsDisposed&&zlBusy,"应用已退出");
  Require(!cancelBatch,stopReason);
  Require(boss.Visible&&WindowState!=FormWindowState.Minimized,"官网已隐藏，操作停止");
 }
 async Task ZlPause(string message){
  zlPaused=true;zlContinue=false;
  try{
   await desk.ExecuteScriptAsync("zlPrompt("+json.Serialize(message)+")");
   var until=DateTime.UtcNow.AddMinutes(5);
   while(!zlContinue){
    ZlActive();
    Require(DateTime.UtcNow<until,"等待超时，请重新核对清单");
    await Task.Delay(200);
   }
   ZlActive();
  }finally{
   zlPaused=false;
  }
  if(!IsDisposed)await desk.ExecuteScriptAsync("zlPrompt('')");
 }
 async Task<string> ZlPage(Target job,string phase){
  ZlActive();
  if(boss.Source==null||!ZlAddress(boss.Source.AbsoluteUri))return "等待：智联页面加载中";
  var script="("+Resource("zl-action.js")+")("+json.Serialize(job)+","+json.Serialize(phase)+","+json.Serialize(zlAccount??"")+")";
  var raw=await boss.ExecuteScriptAsync(script);
  return json.Deserialize<string>(raw);
 }
 async Task<string> ZlWait(Target job,bool receipt){
  string last="等待：网页加载";
  var until=DateTime.UtcNow.AddMinutes(10);
  for(int n=0;n<48;n++){
   await Task.Delay(250);
   ZlActive();
   Require(DateTime.UtcNow<until,"岗位核对超时");
   var state=await ZlPage(job,receipt?"receipt":"inspect");
   if(String.IsNullOrEmpty(state))continue;
   if(state=="请完成官网验证"||state=="请登录智联"||state=="请在官网核对简历并完成投递"){
    await ZlPause(state+(receipt?"。已点过投递，仅核对回执":"。完成后将重新核对岗位"));
    if(!receipt&&(boss.Source==null||boss.Source.GetLeftPart(UriPartial.Path)!=job.link))boss.CoreWebView2.Navigate(job.link);
    n=-1;continue;
   }
   if(state.StartsWith("等待：")){last=state;continue;}
   if(!receipt&&state.StartsWith("就绪|")){
    var name=state.Substring(3);
    if(!String.IsNullOrEmpty(zlUser)&&!String.IsNullOrEmpty(name))Require(name==zlUser,"当前智联账号与已绑定账号不符");
    if(zlAccount==null){
     var shown=!String.IsNullOrEmpty(name)?name:(zlUser??"");
     await ZlPause((shown==""?"未能读取智联昵称，请亲自核对当前账号":"智联账号 "+shown)+"。请确认默认简历正确，继续后将真实投递");
     zlAccount=name;
     n=-1;continue;
    }
    Require(name==zlAccount,"智联账号信息发生变化");
   }
   return state;
  }
  return last;
 }
 async Task<bool> ZlLocal(Target job,string stage){
  return await desk.ExecuteScriptAsync("zlLocal("+json.Serialize(job)+","+json.Serialize(stage)+")")=="true";
 }
 void ValidateZl(Request r,bool send){
  Require(r.jobs!=null&&r.jobs.Length>0,"没有智联岗位");
  Require(check?r.account=="测试智联账号":zlConnected&&!String.IsNullOrWhiteSpace(zlUser)&&zlUser==r.account,"请先在智联官网登录并确认智联账号");
  if(send)Require(zlApproved&&reviewed!=null&&approval!=null&&r.token==approval&&(DateTime.UtcNow-reviewedAt).TotalMinutes<15,"名单过期，请重新确认");
  var firms=new HashSet<string>();
  var links=new HashSet<string>();
  int previous=-1;
  foreach(var j in r.jobs){
   Require(j!=null&&!String.IsNullOrWhiteSpace(j.company)&&!String.IsNullOrWhiteSpace(j.title)&&
    System.Text.RegularExpressions.Regex.IsMatch(j.link??"",@"^https://www\.zhaopin\.com/jobdetail/[a-zA-Z0-9_-]+\.htm\z"),"智联岗位链接无效");
   Require(firms.Add(NormCompany(j.company))&&links.Add(j.link),"重复公司或岗位");
   if(send){
    int index=reviewed.FindIndex(x=>x.link==j.link&&x.title==j.title&&x.company==j.company);
    Require(index>previous,"确认名单发生变化");previous=index;
   }
  }
 }
 async Task ReceiveZl(Request r){
  if(batchBusy)return;
  bool send=r.batchAction=="zlSend";
  batchBusy=true;zlBusy=true;cancelBatch=false;stopReason="已停止";zlAccount=null;
  int done=0,skipped=0;
  string error="";
  var notes=new List<string>();
  Target armed=null;
  bool dispatched=false;
  try{
   ValidateZl(r,send);
   InvalidateReview();
   Require(await desk.ExecuteScriptAsync("zlValidate("+json.Serialize(r.jobs)+")")=="true","智联清单已变更，请重新核对");
   Require(!cancelBatch,stopReason);
   if(check)await desk.ExecuteScriptAsync("window.checkedBatch="+json.Serialize(r)+";void 0");
   if(!send){
    reviewed=new List<Target>(r.jobs);approval=Guid.NewGuid().ToString("N");reviewedAt=DateTime.UtcNow;zlApproved=true;
   }else if(!check){
    Tab(true);
    for(int i=0;i<r.jobs.Length;i++){
     ZlActive();
     var job=r.jobs[i];
     string progress="智联 "+(i+1)+"/"+r.jobs.Length+" · "+job.company;
     Status(progress);
     boss.CoreWebView2.Navigate(job.link);
     var state=await ZlWait(job,false);
     if(state=="已投递"||state=="岗位已关闭"){
      Require(await ZlLocal(job,state),"状态未保存");
      skipped++;notes.Add(job.company+" · 官网显示"+state);continue;
     }
     if(state.StartsWith("等待：")||state.StartsWith("外部申请")){
      skipped++;notes.Add(job.company+" · "+SkipReason(state)+"，未点击");continue;
     }
     Require(state.StartsWith("就绪|"),state);
     while(contactClock.IsRunning&&RemainingGap(contactClock.ElapsedMilliseconds)>0){ZlActive();await Task.Delay(120);}
     ZlActive();
     Require(await ZlLocal(job,"reserve"),"本地状态已变化或保存失败");
     armed=job;dispatched=false;
     ZlActive();
     dispatched=true;
     var action=await ZlPage(job,"click");
     if(!String.IsNullOrEmpty(action)&&action!="已点击")dispatched=false;
     Require(action=="已点击",action??"页面切换");
     contactClock.Restart();
     var receipt=await ZlWait(job,true);
     Require(receipt=="已投递",receipt);
     Require(await ZlLocal(job,"receipt"),"回执未保存");
     armed=null;done++;notes.Add(job.company+" · 官网显示已投递");
    }
   }
  }catch(Exception ex){
   InvalidateReview();
   error=ex is InvalidOperationException?ex.Message:"页面异常，已停止";
  }
  try{
   if(armed!=null&&!dispatched&&!IsDisposed){
    try{if(await ZlLocal(armed,"release"))armed=null;}catch{}
   }
   if(armed!=null)error+=" · "+armed.company+" 结果未知，请到官网核对，勿重复投递";
  }finally{
   batchBusy=false;zlBusy=false;zlPaused=false;zlAccount=null;
  }
  if(IsDisposed)return;
  if(send)Tab(false);
  var report=new {send,done,skipped,notes,error,token=approval,jobs=r.jobs,unknown=armed!=null};
  await desk.ExecuteScriptAsync("zlFinished("+json.Serialize(report)+")");
 }
}
