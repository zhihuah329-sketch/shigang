# 拾岗 · Shigang

面向所有求职者的开源 Windows 桌面求职工作台（基于 WinForms + Edge WebView2）。支持 **BOSS 直聘与智联招聘双平台**、多账号独立本地档案与独立账号绑定、智能岗位检索、结构化个人画像与经历库、去 AI 味话术 Agent、逐批人工确认沟通/投递与求职进度看板。

> **免责与隐私声明**
> - 本项目为第三方开源工具，**与 BOSS 直聘、智联招聘官方无任何关联**。请遵守目标平台的使用规范，高频操作可能触发平台验证或账号受限风险，使用风险由用户自行承担。
> - **数据完全存储在用户本机**（`%LOCALAPPDATA%\ShigangStudio`），源码与安装包内**不包含任何个人简历、账号、Cookie 或 API Key**。
> - 打开确认名单不会联系任何人，点击「确认并发送」后才逐家核对发送；**不会自动发送附件简历**。
> - AI 能力为完全可选，仅在你主动配置自己的兼容 OpenAI Chat Completions 接口并触发生成时调用，且自动脱敏手机号、邮箱与链接。

## 界面预览

> 以下截图均使用虚构演示数据生成，不含任何真实用户信息。

### 工作台与智能检索
![工作台首页](docs/images/01-home.png)

### 岗位库与智能筛选
![岗位库智能筛选](docs/images/02-library.png)

### 用户中心 · 去 AI 味话术 Agent
![话术 Agent](docs/images/03-agent.png)

### 求职跟进看板
![求职跟进看板](docs/images/04-board.png)

### 自定义主题与外观配色
![外观与配色](docs/images/05-appearance.png)

## 核心功能

- **双平台支持与独立账号绑定**：支持在 **BOSS 直聘** 与 **智联招聘** 之间一键切换，两个平台的岗位库、待投递清单、账号绑定状态与头像完全独立隔离。
- **多账号独立档案**：支持自由切换/新建本机档案，不同账号的岗位库、简历经历和网页登录态完全隔离。
- **全行业海投高召回与智能检索**：支持「海投宽松模式（默认开启）」与精准模式一键切换，覆盖 17 大专业门类、56 个职业族群及未收录冷门专业词根自动兜底，向下兼容学历与可选薪资预期（不选不筛选），并支持结合个人画像/经历扩词与 AI 荐词。
- **用户中心与结构化经历库**：填写基础求职画像，卡片化管理项目/实习/竞赛/科研经历，支持本地解析 PDF / DOCX / TXT 简历并提取经历。
- **去 AI 味话术 Agent**：结合个人画像与启用经历生成自然口语化的开场白，支持对话调教、保存全局风格与参考样稿，并在「确认投递」前自动逐家定制。
- **逐批核对与求职跟进看板**：发送前逐家校验链接、公司、岗位与沟通状态；已沟通岗位自动进入「跟进看板」（已沟通 → 已投递 → 笔试 → 面试 → Offer），支持一键推进与拖拽换列。
- **自定义外观与配色**：内置 6 套配色预设及实时取色器，支持同步 Windows 11 原生顶部标题栏颜色与窗口标题。

## 下载与安装（普通用户）

1. 下载发布包 `Shigang-Setup-v1.5.2.exe`（Windows 10/11 x64，无需管理员权限）。
2. 双击运行安装向导，选择安装目录即可自动创建桌面与开始菜单快捷方式（卸载可在 Windows「设置 → 应用」中一键完成）。
3. 运行环境要求：Windows 10/11 x64 与 Microsoft Edge WebView2 Runtime（Windows 11 默认内置，安装程序也会自动检测）。

## 从源码构建（开发者）

### 环境要求
- Windows 10/11 x64（自带 .NET Framework 4.x `csc.exe`）
- Node.js 18+
- WebView2 运行时 DLL（放置在 `vendor/webview2/`：`Microsoft.Web.WebView2.Core.dll`、`Microsoft.Web.WebView2.WinForms.dll`、`WebView2Loader.dll`）

### 构建与测试命令
```powershell
npm install
powershell -ExecutionPolicy Bypass -File ./build.ps1         # 运行 JS 回归测试并构建 release/
powershell -ExecutionPolicy Bypass -File ./test-release.ps1  # 运行 WebView2 隔离离线自检
powershell -ExecutionPolicy Bypass -File ./build-setup.ps1   # 打包单文件 Windows 安装程序 Setup.exe
```

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。内置的 PDF.js 与 JSZip 分别遵循其各自开源协议（见 `PDFjs-LICENSE.txt`、`JSZip-LICENSE.txt`）。
