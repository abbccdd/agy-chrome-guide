# AGY Chrome Guide

Watch Antigravity work in an existing Chrome profile. A Windows / Node.js companion for Chrome DevTools MCP with a visible cursor, profile selection and local pause controls.

**非官方项目** · Windows 11 · Node.js 24 · chrome-devtools-mcp 1.16.0

在日常 Chrome 里看见 Gemini 正在操作哪个标签、哪个账号、哪个控件。适合希望复用已登录网页、同时区分两个 Chrome 个人资料的 Antigravity CLI / App 用户。

## 使用

- 用 chrome-shared 的 new_page 打开网页。默认 main（大号），指定 profile 为 secondary 切换到小号。每次通过唯一的临时地址定位新标签。Chrome 可能把新窗口带到前台。
- 新建页的边框和顶部状态条显示账号标签与操作。接管已有页时不猜账号。虚拟光标指示点击、悬停、填写、上传和拖动，系统鼠标不移动。空闲约 25 秒后标记消失。
- 双击 pause.cmd 暂停后续浏览器工具调用，双击 resume.cmd 恢复。作用范围为使用同一安装目录加载 pointer.mjs 的进程。已经发出的动作不能撤回，其他浏览器工具不受影响。
- 先用 take_snapshot 读取页面结构。需要看布局时用 take_screenshot，默认 JPEG 质量 78，可显式指定 PNG。截图前移除本连接的提示及页面指针。未指定 filePath 且达到 2,000,000 字节时返回错误，可缩小到元素或降低质量。插件不会自动把超限截图写成临时文件。客户端仍可能把返回图片保存到对话历史。
- 若需保留成果，显式指定工作区里的 filePath 并使用获准的路径。上传沿用上游 upload_file 及其路径权限。

## 安装

准备已登录的独立 Chrome 用户数据目录。在 chrome://version 核对个人资料路径，最后一级为个人资料目录。示例路径请按本机修改。使用非默认数据目录，保持调试端口 9222 仅限本机使用。连接权限覆盖整个实例的可见标签。仅向信任的客户端开放。

```powershell
npm ci --ignore-scripts
node setup.mjs "C:\Program Files\Google\Chrome\Application\chrome.exe" "D:\BrowserData" "Profile 1" "Default"
npm test
```

只有一个账号时省略最后的 "Default"。配置脚本读取 Chrome Local State，生成本地 guide.local.json（路径、目录名和账号校验摘要）。不要分享此文件。合并终端输出的 chrome-shared 条目至 Antigravity 的 MCP 配置，保留其他服务，重启 MCP。脚本不会修改客户端配置。Chrome 未启动时先调用 new_page。如果实例已运行但没有开启调试，请先手动退出该实例后重试。网站自身的账号需另外核对。

可在规则中写入「日常浏览使用 chrome-shared.new_page，默认 main，小号 secondary。用户明确指定已有标签时按 pageId 操作。先读取结构，必要时截图。用户暂停后等待恢复。」

命令行也可打开网页并得到 targetId。

```powershell
node profiles.mjs https://example.com/
node profiles.mjs https://example.com/ secondary
node control.mjs status
```

## 维护与限制

通过 Node registerHooks 在运行时适配上游代码，保留 package-lock.json 的固定版本。无需安装 Chrome 扩展。升级上游前重新验证所有挂钩。浏览器内部页、后台标签、原生对话框和部分受限页面可能无法显示标记。标记只用于提示，网页能修改它。不要用它判断网页身份。

可选的 CLI 历史图片清理默认关闭。仅在明确希望旧对话失去截图时，在项目目录创建 cache.local.json，例如 `{"roots":["D:/Example/antigravity-cli"],"days":30}`。加载 pointer.mjs 时检查超过期限的非活跃记录，通过 transcript_full.jsonl 中的工具、步骤和本地路径核对自动截图与读取预览，永久删除匹配图片。不会清理客户端数据库、主动保存的文件或整个附件目录。删除配置即可关闭。卸载时移除 MCP 条目并重启客户端。

## 参考

[Google Antigravity /browser](https://antigravity.google/docs/commands/browser/) · [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) · [AGY in Chrome](https://github.com/MainMi/agy-in-chrome) · [Antigravity Plugin](https://github.com/Riccardo-Vecchi/antigravity-plugin/blob/main/docs/BROWSER_USE.md)

独立实现，使用上游 npm 依赖。与 Google 无隶属关系。
