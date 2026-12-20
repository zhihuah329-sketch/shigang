using System;
using System.IO;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;

partial class Studio {
 bool batchBusy,cancelBatch,openingChat;
 string stopReason;
 void StopBatch(string reason){if(!cancelBatch)stopReason=reason;cancelBatch=true;}
 readonly System.Diagnostics.Stopwatch contactClock=new System.Diagnostics.Stopwatch();
 const int ContactGapMs=3000;
 static int RemainingGap(long elapsed){
  return (int)Math.Max(0L,ContactGapMs-elapsed);
 }
 async Task<bool> WaitForContact(string progress){
  int seconds=-1;
  bool waited=false;
  while(contactClock.IsRunning){
   Active();
   int remaining=RemainingGap(contactClock.ElapsedMilliseconds);
   if(remaining==0)break;
   waited=true;
   int current=(remaining+999)/1000;
   if(current!=seconds){seconds=current;Status(progress+" · "+seconds+" 秒后复核");}
   await Task.Delay(Math.Min(remaining,120));
  }
  Active();
  return waited;
 }
 string approval;
 DateTime reviewedAt;
 List<Target> reviewed;
 public class Target {
  public string company{get;set;}
  public string title{get;set;}
  public string link{get;set;}
  public string msg{get;set;}
 }
 public class Request {
  public string batchAction{get;set;}
  public string account{get;set;}
  public string token{get;set;}
  public Target[] jobs{get;set;}
 }
 static string NormCompany(string s){
  return System.Text.RegularExpressions.Regex.Replace((s??"").Normalize(System.Text.NormalizationForm.FormKC).ToLowerInvariant(),@"\s+","");
 }
 static bool IsChat(Uri uri){
  return uri!=null&&uri.GetLeftPart(UriPartial.Path).TrimEnd('/')=="https://www.zhipin.com/web/geek/chat";
 }
 static string Resource(string name){
  using(var r=new StreamReader(typeof(Studio).Assembly.GetManifestResourceStream(name)))return r.ReadToEnd();
 }
 void InvalidateReview(){approval=null;reviewed=null;zlApproved=false;}
 void Require(bool test,string reason){if(!test)throw new InvalidOperationException(reason);}
 void Active(){
  Require(!check&&!IsDisposed,"应用正在退出");
  Require(!cancelBatch,stopReason);
  Require(connected,"账号未连接");
  Require(WindowState!=FormWindowState.Minimized,"拾岗已最小化，操作停止");
  Require(boss.Visible,"官网页面已隐藏，操作停止");
 }
 async Task CheckUser(){
  Active();
  Require(!String.IsNullOrEmpty(user),"账号无法核对");
  for(int n=0;n<12;n++){
   var who=await Identity();
   if(who==user){Active();return;}
   if(!String.IsNullOrEmpty(who))throw new InvalidOperationException("账号无法核对");
   await Task.Delay(200);Active();
  }
  throw new InvalidOperationException("账号无法核对");
 }
 async Task<string> Page(string js){
  Active();
  var answer=json.Deserialize<string>(await boss.ExecuteScriptAsync(js));
  Require(!String.IsNullOrEmpty(answer),"页面切换或无法读取");
  return answer;
 }
 string ActionScript(Target j,bool click){
  return "("+Resource("action.js")+")("+json.Serialize(j)+","+(click?"true":"false")+")";
 }
 async Task<string> Inspect(Target j){
  Active();
  string script=ActionScript(j,false);
  string missing=null,shown=null;
  boss.CoreWebView2.Navigate(j.link);
  for(int n=0;n<48;n++){
   await Task.Delay(250);Active();
   if(boss.Source==null||boss.Source.GetLeftPart(UriPartial.Path)!=j.link){missing=null;continue;}
   var ready=json.Deserialize<string>(await boss.ExecuteScriptAsync("document.readyState"));
   if(ready!="complete"){missing="页面脚本加载中";continue;}
   var response=await Page(script);
   if(response.StartsWith("等待：")){
    missing=response.Substring(3);
    if(n>=6&&missing!=shown){shown=missing;Status("核对中 · "+j.company+" · "+missing);}
    continue;
   }
   if(response=="可沟通"){
    await Task.Delay(450);Active();
    response=await Page(script);
    if(response.StartsWith("等待：")){missing=response.Substring(3);continue;}
   }
   await CheckUser();
   return response;
  }
  Require(missing!=null,"官网未打开目标岗位，请检查登录和网络");
  await CheckUser();
  return "未核对|"+missing;
 }
 static bool MissingTarget(string state){
  return state.StartsWith("未核对|")||state.StartsWith("等待：")||state=="官网沟通按钮不可用";
 }
 void CheckReviewRules(){
  Require(MissingTarget("未核对|职位名称未匹配")&&MissingTarget("官网沟通按钮不可用")&&
    !MissingTarget("登录、验证或岗位受限")&&!MissingTarget("页面不匹配"),"stop rules failed");
 }
 static string SkipReason(string state){
  return state.Replace("未核对|","").Replace("等待：","");
 }
 async Task<string> Chat(Target j){
  var script="("+Resource("chat-send.js")+")("+json.Serialize(j)+",";
  var attempt=json.Serialize(Guid.NewGuid().ToString("N"));
  string phase="prepare",last="等待：聊天窗口未出现";
  bool continued=false;
  for(int n=0;n<60;n++){
   await Task.Delay(n==0&&phase=="submit"?120:200);Active();
   var address=boss.Source;
   Require(address!=null&&(address.GetLeftPart(UriPartial.Path)==j.link||IsChat(address)),"官网跳转到其他页面");
   var who=await Identity();
   if(String.IsNullOrEmpty(who)){last=IsChat(address)?"消息中心账号待核实":"页面切换中，账号待核实";continue;}
   Require(who==user&&!String.IsNullOrEmpty(user),"账号无法核对");
   var state=await Page(script+json.Serialize(phase)+","+attempt+")");
   if(phase=="prepare"&&state=="等待：已点击继续沟通，正在打开聊天窗口"&&!continued){continued=true;n=-1;last=state;continue;}
   if(phase=="prepare"&&state=="已填写，等待发送按钮"){phase="submit";n=-1;continue;}
   if(phase=="submit"&&state=="已提交自定义消息"){phase="receipt";n=-1;continue;}
   if(phase=="receipt"&&state=="已确认自定义消息")return state;
   if(!state.StartsWith("等待："))throw new InvalidOperationException(state);
   last=state;
  }
  throw new InvalidOperationException((phase=="receipt"?"已点发送，结果未知 · ":"未确认自定义消息 · ")+last);
 }
 async Task<bool> LocalCheck(Target j,string step){
  return await desk.ExecuteScriptAsync("batchLocal("+json.Serialize(j)+","+json.Serialize(step)+")")=="true";
 }
 void Validate(Request r,bool send){
  Require(!send||!zlApproved,"平台与确认名单不符");
  Require(check?r.account=="测试账号":connected&&!String.IsNullOrWhiteSpace(user)&&user==r.account,"请先在官网登录并确认当前账号");
  Require(r.jobs!=null&&r.jobs.Length>0,"没有可处理的岗位");
  Require(send||r.batchAction=="review","无效请求");
  if(send)Require(reviewed!=null&&approval!=null&&r.token==approval&&(DateTime.UtcNow-reviewedAt).TotalMinutes<15,"确认页已过期，请重新打开投递名单");
  var ids=new HashSet<string>();
  var companies=new HashSet<string>(StringComparer.Ordinal);
  var texts=new HashSet<string>();
  int previous=-1;
  foreach(var j in r.jobs){
   Require(j!=null&&!String.IsNullOrWhiteSpace(j.title)&&!String.IsNullOrWhiteSpace(j.company)&&
    System.Text.RegularExpressions.Regex.IsMatch(j.link??"",@"^https://www\.zhipin\.com/job_detail/[\w~-]+\.html\z"),"岗位信息无效");
   Require(ids.Add(j.link)&&companies.Add(NormCompany(j.company)),"公司或岗位重复");
   if(!send){j.msg=null;continue;}
   Require(!String.IsNullOrWhiteSpace(j.msg)&&j.msg.Length<=500&&texts.Add(j.msg.Trim()),"正文缺失或消息重复");
   var index=reviewed.FindIndex(x=>x.link==j.link&&x.title==j.title&&x.company==j.company);
   Require(index>previous,"名单有变化，请重新确认");
   previous=index;
  }
 }
 async Task ReceiveBatch(string raw){
  if(batchBusy)return;
  var request=json.Deserialize<Request>(raw);
  if(request.batchAction=="zlReview"||request.batchAction=="zlSend"){await ReceiveZl(request);return;}
  batchBusy=true;cancelBatch=false;stopReason="已停止";
  var ready=new List<Target>();
  var notes=new List<string>();
  var remaining=new List<string>();
  Target[] approved=null;
  int nextIndex=0;
  Target active=null;
  int completed=0,skipped=0,total=0;
  bool sending=false,armed=false,clickStarted=false;
  string error="";
  try{
   var req=request;
   sending=req.batchAction=="send";
   Validate(req,sending);
   InvalidateReview();
   total=req.jobs.Length;
   var validation="batchValidate("+json.Serialize(req.jobs)+","+json.Serialize(sending?"validate":"inspect")+")";
   Require(await desk.ExecuteScriptAsync(validation)=="true","清单已改变，请重新打开投递名单");
   Require(!cancelBatch,stopReason);
   if(sending)approved=req.jobs;
   if(check&&sending){
    // The offline test uses the real approval and validation path, never a site action.
    batchBusy=false;
    await desk.ExecuteScriptAsync("window.checkedBatch="+json.Serialize(req)+";void 0");
    return;
   }
   // Build the approval snapshot entirely locally. No navigation before consent.
   if(!sending){
    ready.AddRange(req.jobs);
    reviewed=ready;approval=Guid.NewGuid().ToString("N");reviewedAt=DateTime.UtcNow;
    if(check)await desk.ExecuteScriptAsync("window.checkedBatch="+json.Serialize(req)+";void 0");
   }else for(int i=0;i<total;i++){
    active=req.jobs[i];
    nextIndex=i+1;
    Require(!cancelBatch,stopReason);
    if(!boss.Visible)Tab(true);
    string progress="投递 "+(i+1)+"/"+total+" · "+active.company;
    Status(progress);
    string result=await Inspect(active);
    if(MissingTarget(result)){
     skipped++;notes.Add(active.company+" · "+SkipReason(result)+"，已跳过，未联系");continue;
    }
    if(result=="已有沟通"||result=="岗位已关闭"){
     await LocalCheck(active,result);
     skipped++;notes.Add(active.company+" · "+result+"，已跳过");continue;
    }
    Require(result=="可沟通",result);
    // Count receipt checks and the next inspection toward the minimum interval.
    bool waited=await WaitForContact(progress);
    if(waited){
     Status(progress+" · 核对公司和岗位");
     await CheckUser();
     var latest=await Page(ActionScript(active,false));
     if(latest!=result){
      Require(MissingTarget(latest)||latest=="已有沟通"||latest=="岗位已关闭",latest);
      if(latest=="已有沟通"||latest=="岗位已关闭")await LocalCheck(active,latest);
      skipped++;notes.Add(active.company+" · 官网岗位状态有变化，已跳过，未联系");continue;
     }
    }
    clickStarted=false;
    Require(await LocalCheck(active,"reserve"),"记录未保存或岗位状态变化");
    armed=true;
    await CheckUser();
    var actionScript=ActionScript(active,true);
    Active();
    openingChat=true;
    clickStarted=true;
    var rawClicked=await boss.ExecuteScriptAsync(actionScript);
    var clicked=json.Deserialize<string>(rawClicked);
    Require(!String.IsNullOrEmpty(clicked),"页面切换或无法读取");
    if(clicked=="官网窗口未显示，未点击"||clicked=="登录、验证或岗位受限"||clicked=="页面不匹配"){
     clickStarted=false;
     throw new InvalidOperationException(clicked);
    }
    if(MissingTarget(clicked)||clicked=="已有沟通"||clicked=="岗位已关闭"){
     clickStarted=false;
     // Only these explicit, pre-click returns can release the reservation.
     openingChat=false;
     Require(await LocalCheck(active,clicked=="已有沟通"||clicked=="岗位已关闭"?clicked:"已跳过"),"跳过状态未保存");
     armed=false;skipped++;notes.Add(active.company+" · "+SkipReason(clicked)+"，未点击，已跳过");continue;
    }
    Require(clicked=="已点击",clicked);
    contactClock.Restart();
    var outcome=await Chat(active);
    openingChat=false;
    Require(await LocalCheck(active,outcome),"记录未保存");
    armed=false;completed++;
    notes.Add(active.company+" · 页面显示自定义消息");
   }
  }catch(Exception ex){
   InvalidateReview();
   error=(active==null?"":active.company+" · ")+(ex is InvalidOperationException?ex.Message:"页面异常，已停止");
  }finally{
   openingChat=false;
  }
  // A local reservation before dispatch is reversible. A dispatched click is not.
  if(armed&&!clickStarted&&!IsDisposed){
   bool released=false;
   try{released=await LocalCheck(active,"撤销占位");}catch{}
   if(released){armed=false;error+="。尚未点击，已留在清单";}
   else error+="。尚未点击，本机记录未恢复";
  }
  if(armed){
    error+="。结果未知，请到官网核对，勿重复发起";
    for(int k=nextIndex;k<total;k++)remaining.Add(approved[k].link);
   }
  batchBusy=false;
  if(!IsDisposed){
    if(sending)Tab(false);
    var report=new {sending,total,completed,skipped,unknown=armed?1:0,error,notes,remaining=armed?remaining:null,token=approval,jobs=ready};
    await desk.ExecuteScriptAsync("batchFinished("+json.Serialize(report)+")");
  }
 }
}
