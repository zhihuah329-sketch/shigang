using System;
using System.IO;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Drawing;
using System.Net.Http;
using System.Text;
[assembly:System.Reflection.AssemblyVersion("1.5.1.0")]
[assembly:System.Reflection.AssemblyFileVersion("1.5.1.0")]
partial class Studio:Form {
 static bool check,resumeCheck;
 static string Version {get{return typeof(Studio).Assembly.GetName().Version.ToString(3);}}
 WebView2 desk=new WebView2(),boss=new WebView2();
 JavaScriptSerializer json=new JavaScriptSerializer();
 string root=AppDomain.CurrentDomain.BaseDirectory;
 string local;
 bool scanning,connected,avatarSynced,confirmedClose,zlConnected,zlAvatarSynced;
 string profile,user,pendingBind,zlUser,zlPendingBind;
 static string home=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ShigangStudio");
 static bool again=true;
 System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer(){Interval=3500};
 static string next;
 static string Last{get{return Path.Combine(home,"last.txt");}}
 static string NewKey(){return Guid.NewGuid().ToString("N").Substring(0,12);}
 static string[] Profiles(){
  var dirs=Array.FindAll(Directory.GetDirectories(home,"u-*"),d=>System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(d),@"^u-[\p{L}\p{N}_-]{1,30}$"));
  Array.Sort(dirs,(a,b)=>Directory.GetLastWriteTimeUtc(b).CompareTo(Directory.GetLastWriteTimeUtc(a)));
  return Array.ConvertAll(dirs,d=>Path.GetFileName(d).Substring(2));
 }
 static string Current(){
  Directory.CreateDirectory(home);
  var keys=Profiles();var last=File.Exists(Last)?File.ReadAllText(Last):"";
  return Array.IndexOf(keys,last)>=0?last:keys.Length>0?keys[0]:NewKey();
 }
 void Status(string s){if(!IsDisposed)desk.ExecuteScriptAsync("showStatus("+json.Serialize(s)+")");}
 void Tab(bool site){
  boss.Visible=site;
  if(site)boss.BringToFront();
  desk.ExecuteScriptAsync(site?"markPage('search')":"markPage(page)");
 }
 void LayoutSite(){
  using(var g=CreateGraphics()){
   int left=(int)Math.Ceiling(214*g.DpiX/96);
   boss.SetBounds(left,0,Math.Max(1,ClientSize.Width-left),ClientSize.Height);
  }
 }
 static bool Allowed(string url,bool bossOnly=false){
  Uri u;
  if(!Uri.TryCreate(url,UriKind.Absolute,out u)||u.Scheme!="https"||!u.IsDefaultPort||u.UserInfo!="")return false;
  return u.Host=="zhipin.com"||u.Host.EndsWith(".zhipin.com",StringComparison.Ordinal)||
   (!bossOnly&&(u.Host=="zhaopin.com"||u.Host.EndsWith(".zhaopin.com",StringComparison.Ordinal)));
 }
 static bool ZhaopinList(Uri u){
  return u!=null&&(u.Host=="sou.zhaopin.com"||(u.Host=="www.zhaopin.com"&&
    (u.AbsolutePath.StartsWith("/sou/")||u.AbsolutePath.StartsWith("/jobs/")||u.AbsolutePath=="/sou"||u.AbsolutePath=="/jobs")));
 }
 [STAThread] static void Main(string[] args){
  Guid run;
  if(args.Length>0&&args[0]=="--self-test"){
   Environment.ExitCode=1;
   if(args.Length!=3||!Guid.TryParseExact(args[1],"N",out run))return;
   check=true;resumeCheck=args[2]=="resume";
   home=Path.Combine(Path.GetTempPath(),"Shigang-test-"+run.ToString("N"));
  }
  Application.EnableVisualStyles();
  using(var guard=new System.Threading.Mutex(false,check?null:@"Local\ShigangDesktopV1")){
   try{if(!guard.WaitOne(0)){MessageBox.Show("已有投递台在运行");return;}}catch(System.Threading.AbandonedMutexException){}
   next=Current();
   while(again){again=false;string p=next;using(var f=new Studio()){f.profile=p;Application.Run(f);}}
  }
 }
 public Studio(){
  Text=check?"拾岗 · 离线自检":"拾岗";Width=1230;Height=850;MinimumSize=new Size(900,610);
  Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);StartPosition=FormStartPosition.CenterScreen;
  Font=new Font("Microsoft YaHei UI",10);
  HandleCreated+=(s,e)=>{ApplyChrome("#0f232e",null);};
  FormClosing+=(s,e)=>{
   if(check||again||confirmedClose||e.CloseReason!=CloseReason.UserClosing||desk.CoreWebView2==null)return;
   e.Cancel=true;
   Tab(false);
   desk.ExecuteScriptAsync("confirmAppExit("+(batchBusy?"true":"false")+")");
  };
  Shown+=async(s,e)=>{try{await Init();}catch(Exception err){if(check){Console.WriteLine(err.Message);Close();return;}MessageBox.Show("启动失败，请确认已安装 Edge WebView2 运行时。\n"+err.Message);Close();}};
 }
 [System.Runtime.InteropServices.DllImport("dwmapi.dll")]
 static extern int DwmSetWindowAttribute(IntPtr hwnd,int attr,ref int value,int size);
 void ApplyChrome(string hex,string titleText){
  if(!check&&!String.IsNullOrWhiteSpace(titleText))Text=titleText.Trim().Length>40?titleText.Trim().Substring(0,40):titleText.Trim();
  if(!IsHandleCreated||String.IsNullOrWhiteSpace(hex)||hex.Length!=7||hex[0]!='#')return;
  try{
   int r=Convert.ToInt32(hex.Substring(1,2),16),g=Convert.ToInt32(hex.Substring(3,2),16),b=Convert.ToInt32(hex.Substring(5,2),16);
   bool dark=(0.299*r+0.587*g+0.114*b)<150;
   int darkMode=dark?1:0;
   int caption=(b<<16)|(g<<8)|r;
   int text=dark?0x00F5F1E7:0x00332813;
   DwmSetWindowAttribute(Handle,20,ref darkMode,4);
   DwmSetWindowAttribute(Handle,35,ref caption,4);
   DwmSetWindowAttribute(Handle,36,ref text,4);
  }catch{}
 }
 async Task Init(){
  var dir=Path.Combine(home,"u-"+profile);
  Directory.CreateDirectory(dir);File.WriteAllText(Last,profile);
  FormClosed+=(s,e)=>{timer.Stop();timer.Dispose();};
  var env=await CoreWebView2Environment.CreateAsync(null,dir);
  desk.Dock=DockStyle.Fill;boss.Visible=false;Resize+=(s,e)=>LayoutSite();LayoutSite();
  foreach(var v in new[]{desk,boss}){Controls.Add(v);await v.EnsureCoreWebView2Async(env);}
  desk.CoreWebView2.Settings.IsZoomControlEnabled=false;
  if(check)boss.CoreWebView2.NavigationStarting+=(s,e)=>{e.Cancel=true;};
  local=new Uri(Path.Combine(root,"studio.html")).AbsoluteUri;
  desk.CoreWebView2.NavigationStarting+=(s,e)=>{if(e.Uri!=local)e.Cancel=true;};
  desk.CoreWebView2.NewWindowRequested+=(s,e)=>{e.Handled=true;if(!batchBusy&&Allowed(e.Uri)){Tab(true);boss.CoreWebView2.Navigate(e.Uri);}};
  desk.CoreWebView2.NavigationStarting+=(s,e)=>{if(batchBusy)StopBatch("工作台页面发生跳转");InvalidateReview();};
  boss.CoreWebView2.NavigationStarting+=(s,e)=>{
   if(zlBusy&&!ZlAddress(e.Uri)){e.Cancel=true;StopBatch("智联请求跳转到其他站点，已停止");return;}
   if(!Allowed(e.Uri,batchBusy&&!zlBusy)&&e.Uri!="about:blank")e.Cancel=true;
  };
  boss.CoreWebView2.NewWindowRequested+=(s,e)=>{
   e.Handled=true;
   if(zlBusy){StopBatch("智联请求打开新窗口，请手动核对");return;}
   if(!Allowed(e.Uri,batchBusy))return;
   if(batchBusy&&(!openingChat||cancelBatch||!IsChat(new Uri(e.Uri)))){StopBatch("官网请求打开非当前会话的新窗口，已暂停");return;}
   boss.CoreWebView2.Navigate(e.Uri);
  };
  boss.CoreWebView2.Settings.IsWebMessageEnabled=false;
  var commands=new System.Collections.Generic.Dictionary<string,Action>();
  commands.Add("messages",()=>{Tab(true);boss.CoreWebView2.Navigate("https://www.zhipin.com/web/geek/chat");});
  commands.Add("zlLogin",()=>{zlConnected=false;zlPendingBind=null;desk.ExecuteScriptAsync("zlAccount('')");Status("请在智联官网登录后点「确认账号」");Tab(true);boss.CoreWebView2.Navigate("https://i.zhaopin.com/");});
  commands.Add("zlMessages",()=>{Tab(true);boss.CoreWebView2.Navigate("https://i.zhaopin.com/schedule");});
  commands.Add("zlConfirm",async()=>{
   try{
    var name=await ZlIdentity();
    if(String.IsNullOrWhiteSpace(name)){Status("请在智联官网登录并进入个人中心或职位页");return;}
    var bound=Path.Combine(dir,"zl-account.txt");
    if(File.Exists(bound)){
     var saved=File.ReadAllText(bound);
     if(saved!=name){
      zlPendingBind=null;
      Status("智联账号不符，请点左下角切换档案");
      await desk.ExecuteScriptAsync("showAuthPrompt('zlMismatch',"+json.Serialize(name)+","+json.Serialize(saved)+")");
      return;
     }
     zlPendingBind=null;zlUser=name;zlConnected=true;Status("已连接智联 "+name);
     var av=await ZlAvatarUrl();zlAvatarSynced=!String.IsNullOrEmpty(av);
     await desk.ExecuteScriptAsync("clearAuthPrompt();zlAccount("+json.Serialize(zlUser)+","+json.Serialize(av)+")");Tab(true);
     return;
    }
    zlPendingBind=name;
    Status("请在左下角确认绑定智联 "+name);
    await desk.ExecuteScriptAsync("showAuthPrompt('zlBind',"+json.Serialize(name)+")");
   }catch{Status("请在智联个人中心或职位页重试");}
  });
  commands.Add("zlConfirmBind",async()=>{
   try{
    if(String.IsNullOrWhiteSpace(zlPendingBind)){Status("请先点「确认账号」");return;}
    var name=await ZlIdentity();
    if(name!=zlPendingBind){zlPendingBind=null;Status("智联账号已变化，请重试");await desk.ExecuteScriptAsync("clearAuthPrompt()");return;}
    var bound=Path.Combine(dir,"zl-account.txt");
    File.WriteAllText(bound,name);zlUser=name;zlConnected=true;zlPendingBind=null;Status("已绑定智联 "+name);
    var av=await ZlAvatarUrl();zlAvatarSynced=!String.IsNullOrEmpty(av);
    await desk.ExecuteScriptAsync("clearAuthPrompt();zlAccount("+json.Serialize(zlUser)+","+json.Serialize(av)+")");Tab(true);
   }catch{Status("智联绑定失败，请在智联个人中心或职位页重试");}
  });
  commands.Add("inspect",()=>{if(boss.Source!=null)Tab(true);});
  commands.Add("desk",()=>Tab(false));
  commands.Add("login",()=>{connected=false;desk.ExecuteScriptAsync("account('')");Status("登录后点「确认账号」");Tab(true);boss.CoreWebView2.Navigate("https://www.zhipin.com/web/geek/jobs");});
  commands.Add("confirm",async()=>{
   try{
    var name=await Identity();
    if(String.IsNullOrWhiteSpace(name)){Status("请在官网登录并进入职位页");return;}
    var bound=Path.Combine(dir,"account.txt");
    if(File.Exists(bound)){
     var saved=File.ReadAllText(bound);
     if(saved!=name){
      pendingBind=null;
      Status("昵称不符，请点左下角切换档案");
      await desk.ExecuteScriptAsync("showAuthPrompt('mismatch',"+json.Serialize(name)+","+json.Serialize(saved)+")");
      return;
     }
     pendingBind=null;user=name;connected=true;Status("已连接 "+name);
     var av=await AvatarUrl();avatarSynced=!String.IsNullOrEmpty(av);
     await desk.ExecuteScriptAsync("clearAuthPrompt();account("+json.Serialize(user)+","+json.Serialize(av)+")");Tab(true);
     return;
    }
    pendingBind=name;
    Status("请在左下角确认绑定 "+name);
    await desk.ExecuteScriptAsync("showAuthPrompt('bind',"+json.Serialize(name)+")");
   }catch{Status("请在职位页重试");}
  });
  commands.Add("confirmBind",async()=>{
   try{
    if(String.IsNullOrWhiteSpace(pendingBind)){Status("请先点「确认账号」");return;}
    var name=await Identity();
    if(name!=pendingBind){pendingBind=null;Status("账号已变化，请重试");await desk.ExecuteScriptAsync("clearAuthPrompt()");return;}
    var bound=Path.Combine(dir,"account.txt");
    File.WriteAllText(bound,name);user=name;connected=true;pendingBind=null;Status("已绑定 "+name);
    var av=await AvatarUrl();avatarSynced=!String.IsNullOrEmpty(av);
    await desk.ExecuteScriptAsync("clearAuthPrompt();account("+json.Serialize(user)+","+json.Serialize(av)+")");Tab(true);
   }catch{Status("绑定失败，请在职位页重试");}
  });
  commands.Add("cancelBind",()=>{pendingBind=null;zlPendingBind=null;Status("已取消");});
  commands.Add("switch",()=>{
   
   Tab(false);
   var accounts=Array.ConvertAll(Profiles(),key=>{
    var file=Path.Combine(home,"u-"+key,"account.txt");
    var zfile=Path.Combine(home,"u-"+key,"zl-account.txt");
    var names=new System.Collections.Generic.List<string>();
    if(File.Exists(file))names.Add("BOSS:"+File.ReadAllText(file));
    if(File.Exists(zfile))names.Add("智联:"+File.ReadAllText(zfile));
    return new {key=key,label=names.Count>0?String.Join(" / ",names.ToArray()):"未绑定 · "+key};
   });
   desk.ExecuteScriptAsync("switchAccount("+json.Serialize(profile)+","+json.Serialize(accounts)+")");
  });
  commands.Add("exitNow",async()=>{
   connected=false;pendingBind=null;zlConnected=false;zlPendingBind=null;
   try{boss.CoreWebView2.Navigate("about:blank");await boss.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.Cookies);again=true;Close();}
   catch{Status("未能清除登录态，请在官网退出");}
  });
  commands.Add("exit",()=>{desk.ExecuteScriptAsync("showAuthPrompt('exit')");});
  commands.Add("search",()=>{Tab(true);if(boss.Source==null||boss.Source.AbsolutePath!="/web/geek/jobs")boss.CoreWebView2.Navigate("https://www.zhipin.com/web/geek/jobs");});
  commands.Add("back",()=>{if(boss.CanGoBack)boss.GoBack();});
  commands.Add("save",async()=>{
   if(boss.Source==null){Status("请先打开职位列表");return;}
   if(boss.Source.Host=="www.zhaopin.com"||boss.Source.Host=="sou.zhaopin.com"){await Scan(true);return;}
   if(!connected){Status("请先登录并确认 BOSS 账号");return;}
   await Scan();
  });
  desk.CoreWebView2.WebMessageReceived+=async(s,e)=>{
   if(e.Source!=local)return;
   if(e.WebMessageAsJson.StartsWith("\"")){
    var msg=e.TryGetWebMessageAsString();if(!msg.StartsWith("ui:"))return;
    var cmd=msg.Substring(3);
    if(cmd=="zlResume"){if(zlBusy&&zlPaused)zlContinue=true;return;}
    if(cmd=="stop"){StopBatch("已手动停止本批");Status("已停止后续操作，请核对当前会话");return;}
    if(cmd=="quitNow"){if(batchBusy)StopBatch("正在退出应用");confirmedClose=true;Close();return;}
    if(cmd.StartsWith("chrome:")){
     var parts=cmd.Substring(7).Split(new[]{'|'},2);
     ApplyChrome(parts[0],parts.Length>1?parts[1]:null);
     return;
    }
    if(batchBusy)return;
    InvalidateReview();
    if((cmd=="new"||cmd.StartsWith("profile:"))){
     if(cmd!="new"&&Array.IndexOf(Profiles(),cmd.Substring(8))<0)return;
     next=cmd=="new"?NewKey():cmd.Substring(8);again=true;Close();return;
    }
    if(cmd.StartsWith("job:")){
     string target=cmd.Substring(4);
     if(System.Text.RegularExpressions.Regex.IsMatch(target,@"^https://(?:www\.zhipin\.com/job_detail/[\w~-]+\.html|www\.zhaopin\.com/jobdetail/[\w-]+\.html?|jobs\.zhaopin\.com/[\w-]+\.html?)\z")){
      if(check)await desk.ExecuteScriptAsync("window.checkedURL="+json.Serialize(target));
      else{Tab(true);boss.CoreWebView2.Navigate(target);}
     }
     return;
    }
    Action run;if(commands.TryGetValue(cmd,out run))run();
    return;
   }
   if(e.WebMessageAsJson.TrimStart().StartsWith("{")){
    var fields=json.Deserialize<System.Collections.Generic.Dictionary<string,object>>(e.WebMessageAsJson);
    if(fields!=null&&fields.ContainsKey("batchAction")){
     await ReceiveBatch(e.WebMessageAsJson);return;
    }
    await AI(e.WebMessageAsJson);return;
   }
   Status("请在官网手动沟通");
  };
  timer.Tick+=async(s,e)=>{
   if(!boss.Visible||boss.Source==null)return;
   if(ZhaopinList(boss.Source))await Scan(true);
   else if(boss.Source.AbsolutePath.StartsWith("/web/geek/jobs")||boss.Source.AbsolutePath=="/web/geek/job")await Scan();
  };
  if(check){
   desk.CoreWebView2.NavigationCompleted+=async(s,e)=>{
    try{
     Require(RemainingGap(0)==3000&&RemainingGap(1100)==1900&&RemainingGap(2999)==1&&RemainingGap(3000)==0&&RemainingGap(15000)==0,"interval check failed");
     CheckReviewRules();
     Require(Allowed("https://www.zhaopin.com/jobs/")&&!Allowed("https://www.zhaopin.com/jobs/",true)
      &&!Allowed("https://zhaopin.com.example.org/")&&!Allowed("http://www.zhaopin.com/")
      &&!Allowed("https://example.org@www.zhaopin.com/"),"platform navigation guard");
     var stream=typeof(Studio).Assembly.GetManifestResourceStream("self-test.js");
     using(var reader=new StreamReader(stream)){
      var test=reader.ReadToEnd();
      await desk.ExecuteScriptAsync("window.testResult='running';("+test+")("+(resumeCheck?"true":"false")+").then(r=>window.testResult=r).catch(e=>window.testResult=String(e));void 0");
      string outcome=null;
      for(int n=0;n<100;n++){
       await Task.Delay(80);
       outcome=await desk.ExecuteScriptAsync("window.testResult");
       if(outcome!="\"running\"")break;
      }
      Console.WriteLine("Shigang v"+Version+" | "+(resumeCheck?"restart":"startup")+" | "+outcome);
      if(e.IsSuccess&&outcome=="\"PASS\"")Environment.ExitCode=0;
     }
    }catch(Exception ex){Console.WriteLine(ex.Message);}
    finally{Close();}
   };
  }else timer.Start();
  desk.CoreWebView2.Navigate(local);
 }
 string Script(string file){return File.ReadAllText(Path.Combine(root,file+".js"));}
 public class Prompt{public string id{get;set;}public string endpoint{get;set;}public string model{get;set;}public string key{get;set;}public string prompt{get;set;}}
 public class Answer{public Choice[] choices{get;set;}}
 public class Choice{public Message message{get;set;}}
 public class Message{public string content{get;set;}}
 async Task AI(string data){
  if(check)return;
  string id="",error="",answer="";
  try{
   var q=json.Deserialize<Prompt>(data);id=q.id;
   var uri=new Uri(q.endpoint);
   if(!(uri.Scheme=="https"||(uri.Scheme=="http"&&uri.IsLoopback))||uri.UserInfo!=""||uri.Query!=""||uri.Fragment!="")throw new ArgumentException();
   using(var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false})){
    client.Timeout=TimeSpan.FromSeconds(75);
    client.MaxResponseContentBufferSize=2000000;
    if(!String.IsNullOrEmpty(q.key))client.DefaultRequestHeaders.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",q.key);
    var body=json.Serialize(new {model=q.model,stream=false,messages=new[]{new {role="user",content=q.prompt}}});
    using(var result=await client.PostAsync(uri,new StringContent(body,Encoding.UTF8,"application/json"))){
     if(!result.IsSuccessStatusCode)error="HTTP "+(int)result.StatusCode+" · 请检查地址、模型、权限或额度";
     else{
      var response=json.Deserialize<Answer>(Encoding.UTF8.GetString(await result.Content.ReadAsByteArrayAsync()));
      answer=response.choices[0].message.content;
      if(String.IsNullOrWhiteSpace(answer))error="接口未返回文本";
     }
    }
   }
  }catch(TaskCanceledException){error="请求超时";}catch(HttpRequestException){error="无法连接，请检查网络及接口地址";}catch{error="请检查配置及接口是否支持 Chat Completions";}
  if(!IsDisposed&&!desk.IsDisposed)desk.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {id,error,answer}));
 }
 async Task<string> Identity(){
  if(boss.Source==null||boss.Source.Host!="www.zhipin.com")return null;
  try{
   return json.Deserialize<string>(await boss.ExecuteScriptAsync("(()=>{for(const sel of ['.user-nav .nav-figure .label-text','.nav-figure .label-text','.nav-figure .name','.user-nav .user-name','.user-nav .name','.header-username','.nav-user-name','#header a[href*=\"/web/geek/recommend\"]','.user-nav a[href*=\"/web/geek/recommend\"]']){for(const el of document.querySelectorAll(sel)){const s=(el.innerText||'').trim().split('\\n')[0].trim();if(s&&!/^(推荐|职位|首页|消息|简历|公司|APP|校园|海归|海外)$/.test(s))return s}}return null})()"));
  }catch{return null;}
 }
 async Task<string> AvatarUrl(){
  if(boss.Source==null||boss.Source.Host!="www.zhipin.com")return null;
  try{
   return json.Deserialize<string>(await boss.ExecuteScriptAsync("(()=>{for(const img of document.querySelectorAll('#header .nav-figure img,.user-nav .nav-figure img,.nav-figure img,.user-nav img,.header-user img,.user-avatar img')){const s=img.currentSrc||img.src||'';if(/^https:\\/\\//i.test(s)&&!/(?:logo|favicon|qr|qrcode|badge)/i.test(s))return s}return null})()"));
  }catch{return null;}
 }
 async Task<string> ZlIdentity(){
  if(boss.Source==null||!ZlAddress(boss.Source.AbsoluteUri))return null;
  try{
   return json.Deserialize<string>(await boss.ExecuteScriptAsync("(()=>{if(/登录|注册/.test(document.title))return null;const vis=s=>[...document.querySelectorAll(s)].filter(e=>{const st=getComputedStyle(e);return e.getClientRects().length&&st.visibility!=='hidden'&&st.opacity!=='0'&&!e.closest('[hidden],[aria-hidden=true]')});if(vis('header a,.header a,.login-dialog,[role=dialog],.login-modal').some(e=>/^(登录|登录\\/注册|登录注册)$|请先登录|扫码登录|短信登录/.test((e.innerText||'').replace(/\\s+/g,''))))return null;for(const sel of ['header .user-name','.user-info__name','.user-center__name','.header__user-name','.zp-header .nickname','.nav-user__name','.zp-welcome__username','.resume-info__name','.user-detail__name','.userinfo-name','.user-name','.header .username','.user-info .name','.my-info .name']){for(const el of vis(sel)){const s=(el.innerText||'').trim().split('\\n')[0].trim();if(s&&s.length<=40&&!/^(登录|注册|个人中心|退出|首页|职位|消息|简历|求职|APP|校园|我的)$/.test(s)&&!/登录|注册/.test(s))return s}}return null})()"));
  }catch{return null;}
 }
 async Task<string> ZlAvatarUrl(){
  if(boss.Source==null||!ZlAddress(boss.Source.AbsoluteUri))return null;
  try{
   return json.Deserialize<string>(await boss.ExecuteScriptAsync("(()=>{for(const img of document.querySelectorAll('header img,.zp-header img,.user-info img,.user-avatar img,.resume-info img,.my-info img')){const s=img.currentSrc||img.src||'';if(/^https:\\/\\//i.test(s)&&!/(?:logo|favicon|qr|qrcode|badge|icon)/i.test(s))return s}return null})()"));
  }catch{return null;}
 }
 async Task Scan(bool zhaopin=false){
  if(scanning||batchBusy||boss.Source==null)return;
  if(!zhaopin&&(!connected||boss.Source.Host!="www.zhipin.com"))return;
  var source=boss.Source;
  scanning=true;
  try{
   if(!zhaopin&&await Identity()!=user){Status("请检查登录状态");return;}
   if(!zhaopin&&!avatarSynced){
    var av=await AvatarUrl();
    if(!String.IsNullOrEmpty(av)){avatarSynced=true;await desk.ExecuteScriptAsync("setAvatar("+json.Serialize(av)+")");}
   }
   if(zhaopin&&zlConnected&&!zlAvatarSynced){
    var zav=await ZlAvatarUrl();
    if(!String.IsNullOrEmpty(zav)){zlAvatarSynced=true;await desk.ExecuteScriptAsync("setZlAvatar("+json.Serialize(zav)+")");}
   }
   if(batchBusy||boss.Source!=source)return;
   var data=await boss.ExecuteScriptAsync(Script("scan"));
   if(batchBusy||boss.Source!=source)return;
   if(data=="null"||data=="[]"){Status("未识别到职位，请查看搜索列表");return;}
   var n=await desk.ExecuteScriptAsync("collectPage("+data+","+(zhaopin?"'zl'":"'boss'")+")");
   Status(json.Deserialize<string>(n)??"请在职位列表重试");
  }catch{Status("请等待页面加载后再收录");}finally{scanning=false;}
 }
}
