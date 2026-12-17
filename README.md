# 芊芊乐园

面向 3 岁宝宝的认知启蒙 PWA，适配 iPad 第 9 代（10.2 英寸，iPadOS 17）。宝宝无需识字，依据图形与语音即可完成「认一认」「找一找」；家长通过家长门管理每日可用时长、英文朗读与学习记录。

- 产品需求与验收标准：[需求确认单 v1](docs/需求确认单-v1.md)
- 当前状态：v1 已实现、通过桌面自动化测试并部署至 GitHub Pages；待 iPad 真机验收与语音试听确认
- 线上地址：[https://yajundo.github.io/qianqian-park/](https://yajundo.github.io/qianqian-park/)

<p>
  <img src="docs/screenshots/home.png" alt="首页" width="49%" />
  <img src="docs/screenshots/find.png" alt="找一找" width="49%" />
</p>
<p>
  <img src="docs/screenshots/recognize.png" alt="认一认" width="49%" />
  <img src="docs/screenshots/parent.png" alt="家长中心" width="49%" />
</p>

## 功能概览

- **认知内容**：颜色、形状、动物、生活物品四类，每类 8 项，共 32 项。
- **认一认**：点按卡片播放名称，呈现弹跳反馈；可按家长设置追加英文名称。
- **找一找**：每轮 8 题，听名称选图；每类第一轮 3 个选项，完成后升级为 4 个选项；答错两次出现提示；答对后自动进入下一题。
- **语音与音效**：中文语音由 Tingting 预生成，英文语音由 Samantha 预生成，共 138 个 WAV 文件；正确、错误、点击、完成音效由 Web Audio 合成。
- **家长端**：20 以内加减法家长门；每日可用时长 5、10、15、20、30 分钟或不限；英文朗读开关；清除学习记录；今日与近 7 日学习记录。
- **时长管理**：默认每日 15 分钟；剩余 2 分钟提示一次；到点进入休息页；家长每次可延长 5 分钟，每日最多 2 次；跨日自动重置。
- **PWA**：首次加载后离线可用；支持添加至主屏幕；提供应用图标与 iPad 启动图；新版本在首页或家长中心提示更新，不自动刷新。
- **隐私**：无广告、无内购、无外部链接、无第三方统计；全部数据保存在本机浏览器存储中。

## 技术栈

- Vite 8 + React 19 + TypeScript 7
- vite-plugin-pwa 2（Workbox 预缓存）与 workbox-window
- Playwright 1.66（Chromium 与 WebKit 两套浏览器内核测试）
- Pillow + numpy 生成图标与启动图；macOS `say` 生成语音

## 目录结构

```
.
├─ content/content.json          # 32 项内容、类别与固定语音文案
├─ public/
│  ├─ audio/                     # 预生成语音（WAV）
│  └─ icons/                     # 图标与启动图
├─ scripts/
│  ├─ generate-audio.mjs         # 语音生成脚本
│  └─ generate-icons.py          # 图标与启动图生成脚本
├─ src/                          # 应用源码
├─ tests/                        # Playwright 自动化测试
├─ scripts/deploy-pages.sh       # GitHub Pages 发布脚本
└─ docs/需求确认单-v1.md          # 需求与验收标准
```

## 本地运行

环境要求：Node.js 22 及以上、pnpm 11。

```bash
pnpm install
pnpm dev
```

开发服务器地址默认为 `http://localhost:5173/`。同一局域网内的 iPad 可访问终端输出的 Network 地址进行界面预览；开发模式下不启用 Service Worker，离线与主屏幕安装需使用生产构建。

## 语音与图标

语音与图标已随仓库提交，日常开发无需重新生成。修改 `content/content.json` 的名称或新增内容后，需要重新生成对应语音：

```bash
pnpm audio
```

语音生成仅支持 macOS，使用系统语音 Tingting（中文）与 Samantha（英文），输出 16 位、22050 Hz、单声道 WAV；语速分别为 150 与 140。脚本会同时更新 `public/audio/manifest.json`。

重新生成图标与启动图（macOS，依赖 Python 3、Pillow、numpy）：

```bash
pnpm icons
```

- 应用图标：橙色圆角底加笑脸太阳。
- 启动图尺寸：横屏 2160 × 1620、竖屏 1620 × 2160，对应 iPad 第 9 代。

修改 `content/content.json` 后应核对 `pnpm test:e2e` 中的内容与资源完整性测试。

## 构建

```bash
pnpm build
```

产物位于 `dist/`。默认部署在站点根路径 `/`；部署到 GitHub Pages 项目站点时，需要设置子路径：

```bash
VITE_BASE=/仓库名/ pnpm build
```

## 部署至 GitHub Pages

线上地址：[https://yajundo.github.io/qianqian-park/](https://yajundo.github.io/qianqian-park/)。

当前仓库采用 `gh-pages` 分支发布。发布脚本会按仓库名自动计算 `VITE_BASE`，执行构建，并将 `dist/` 内容推送到 `gh-pages` 分支：

```bash
pnpm deploy:pages
```

首次部署时，在仓库 **Settings → Pages** 中将 **Build and deployment → Source** 设为 **Deploy from a branch**，分支选择 `gh-pages`，目录选择 `/ (root)`。后续更新执行 `pnpm deploy:pages` 即可。

发布脚本依赖本机已配置的 GitHub 凭据，并需对目标仓库具有写入权限。站点地址为：

- 项目仓库：`https://<用户名>.github.io/<仓库名>/`
- 用户站点仓库（仓库名以 `.github.io` 结尾）：`https://<用户名>.github.io/`

如需绑定自定义域名，在 Pages 设置中添加域名，并显式指定根路径重新发布：`VITE_BASE=/ pnpm deploy:pages`。也可以在本地手动构建并上传 `dist/` 到任意 HTTPS 静态托管；`manifest.webmanifest`、`sw.js` 与离线缓存均按 `VITE_BASE` 生成。

手动发布方式：

```bash
VITE_BASE=/仓库名/ pnpm build
touch dist/.nojekyll
# 将 dist/ 全部内容推送到 gh-pages 分支根目录
```

## iPad 安装

1. 在 iPad 的 Safari 中打开部署地址。
2. 点击分享按钮，选择 **添加到主屏幕**。
3. 从主屏幕图标启动应用；首次联网加载并完成缓存后，飞行模式仍可完整使用。
4. 应用图标会在首页或家长中心显示「新版本已就绪」提示，由家长选择「立即更新」或「稍后」。

## 自动化测试

```bash
pnpm test:e2e          # Chromium
pnpm test:e2e:webkit   # WebKit（接近 Safari 内核）
```

首次执行前如缺少浏览器，请先运行 `pnpm exec playwright install chromium webkit`。测试覆盖：

- 32 项内容、固定语音与图标资源完整性
- 首页类别切换、认一认点按记录与语音缓冲实际启动
- 找一找完整一轮、难度升级、答错提示、退出不记轮次、提问重播
- 英文朗读开启后的中文与英文顺序播放
- 家长门验证、设置持久化、家长端暂停计时、清除记录
- 剩余 2 分钟提示仅一次、到点休息、家长延长、每日最多两次延长、不限时长
- 休息后延长返回原玩法
- 横竖屏布局无溢出、儿童主要触控目标不小于 96 px
- 首次缓存后断网仍可进入玩法

最近一次结果：Chromium 19 项通过，WebKit 19 项通过。

## 数据与存储

- 设置键：`qianqian-park:settings:v1`
- 学习数据键：`qianqian-park:data:v1`
- 数据仅包含每日使用时长、认一认不同卡片标识、找一找轮次成绩、延长次数与提醒标记，不包含个人信息。
- 清除学习记录会清空全部学习记录与已用时长统计，家长设置保留。
- 清除 Safari 网站数据或卸载主屏幕应用会同时清除本机学习记录，且不会同步至其他设备。

## 已知限制

- 语音为系统合成音，发音与音色需在真机上试听确认；替换音色只需修改语音脚本并重新生成。
- 学习记录仅保存在本机，不支持账号、云同步与多孩子档案。
- 当前仅针对 iPad 第 9 代与 iPadOS 17 验收；其他 iPad 型号可运行，但启动图与尺寸适配未逐台验证。
- 自动化测试在桌面 Chromium 与 WebKit 中执行，不等于 iPad 真机验收；真机验收清单见需求确认单第 12.8 节。
