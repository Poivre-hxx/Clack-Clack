# Di~~ 使用说明

## 打开桌宠

- **GitHub 下载**　[发布页](https://github.com/Poivre-hxx/Clack-Clack/releases/latest)提供 `Di.exe`、`Di-Windows-x64.zip`、`Di-macOS-universal.zip` 和 `Di.html`。下载文件名省略了波浪号，解压后的程序和界面保留 `Di~~` 名称。
- **网页预览**　用浏览器打开 [index.html](../index.html)。角色和动作可以分别选择。选「入场」或「退场」时还可以更换搭档，拖动进度条逐帧看动作。
- **五只同屏**　打开 `dist/Di~~-Motion.html`，选择敲键、控鼠、移动或待机。选择换班时，可在下拉菜单点选离开者和接班者，也可以连续看完 20 组。
- **单文件预览**　构建后的 `dist/Di~~.html` 可以单独复制。打开「跟随键鼠」，在页面内打字，或在画面上移动指针。网页只接收当前页面的输入。
- **Windows 桌宠**　双击 `dist/Di~~.exe` 即可启动。也可以解压 `Di~~-Windows-x64.zip`，保留同目录下的网页和运行库，打开里面的 `Di~~.exe`。需要 Windows x64、.NET Framework 4.8 和 Microsoft Edge WebView2 运行时。左键拖动桌宠，右键或在托盘菜单中切换角色、暂停、显示按键字母、调整大小或退出。双击托盘图标可把桌宠带回右下角。
- **Mac 桌宠**　适用于 macOS 13 及以上的 Apple 芯片和 Intel Mac。在 Mac 上解压 `Di~~-macOS-universal.zip`，将 `Di~~.app` 拖到「应用程序」后打开。左键拖动桌宠，右键、按住 Control 点按或点击菜单栏的笑脸图标可切换角色、暂停、调整大小、归位或退出。Mac 版通过按键事件计数同步拍爪，不读取或显示具体字母。

Windows 版是本地构建的未签名便携程序。Mac 测试版使用本地临时签名，未经 Apple 公证。若系统提示无法验证开发者，请先核实文件来源并参阅 [Apple 的安全打开说明](https://support.apple.com/zh-cn/102445)。

仓库原先只提供发布资料，未附原版应用源码。Di~~ 独立运行，更新请前往 [Di~~ 发布页](https://github.com/Poivre-hxx/Clack-Clack/releases/latest)。

### 换班音效

狗狗交班时会互相叫着打招呼，白博美滑进和滑出时还会有滑行声。好运兔一边走进画面一边打哈欠，整理衣领后，狗狗会叫一声回应。兔子离开时会回头再打一个哈欠。

Windows 版默认开启换班音效，右键点击桌宠或托盘图标，取消勾选「换班音效」即可静音。网页版点击扬声器按钮即可开关声音。音效已随程序打包，离线也可播放。

### 开机启动

两个桌面版本默认都关闭「开机启动」。右键点击桌宠，选择「开机启动」，确认后，Di~~ 会在登录当前账户时自动打开。点「取消」或关掉弹窗会保持原设置。Mac 上若显示「需系统批准」，请在「系统设置」的「登录项」中检查 Di~~ 的状态。

再次点击已勾选的「开机启动」即可直接关闭，无需确认。桌宠会继续运行。若要移动或重命名程序，建议先关闭开机启动，再从新位置打开程序并重新开启。

## 动作

桌面版和网页首次打开时显示白博美。右键选择「切换角色」，可以在边牧、德牧、西高地、好运兔和博美之间切换。网页中选择博美时，「走路」会改为「滑行」。

白博美戴着粉色云朵发卡，滑行时脚藏在毛里。接班时，它会先停步、歪头，再眯眼举起肉垫打招呼。敲键时左右爪独立轻拍，空闲的那只爪子留在原处。换班时两只狗依次点头。兔子背手踱步，抬眉掩笑，伸爪请对方让座，离开时稍欠身，走几步再回望。

在桌面版和网页「跟随键鼠」中，移动鼠标时角色抬起前爪，画面左下方的小鼠标跟随指针。连续静止 2 秒后，角色放下前爪，恢复待机，小鼠标留在最后的位置。期间再次移动或点击会重新计时，敲键会立即切换到打字动作。手动选择「隔空控鼠」时，预览会一直循环。

五只桌宠的主要外轮廓按同一画布线宽绘制。待机、敲键、控鼠和走路共用 `Choreography.LINE` 的 2.6 像素基准，随桌宠窗口一起缩放。指缝、胡须和衣缝保留较轻的线条。

兔子控鼠时，悬空的前爪和袖口用 21 帧动作画一圈，呼吸和眨眼独立播放。重做图集时，`tools/take-cels.cjs` 会把原片中的袖口和前爪对齐到 `art/plates/rabbit-mouse.png`，再还原待机时的红色和粉色。线宽和颜色在打包图集时处理，桌宠运行时直接使用处理好的帧。

五只的敲键都采用 Seedance 原片中的低位抬爪帧。松键后立即收爪，恢复待机呼吸和眨眼，爪边的字母单独淡出。即使没收到松键信号，最后一拍也只持续 100 毫秒。移动鼠标可随时接管动作。接收到具体字母时，画面左爪负责 QWERT、ASDFG、ZXCVB，右爪负责其余字母。只同步节奏时左右交替。全部动作在本地运行，使用桌宠不消耗生成积分。

### 按键字母

Windows 版每次启动默认开启「显示按键字母」。按下 A–Z 时，字母会在相应前爪旁短暂浮起，画面中的键盘也会亮起对应键帽。右键取消勾选即可隐藏字母，只保留拍爪动作。字母来自键盘上的物理键位，使用中文输入法时显示拼音按键，不读取输入法候选词或上屏文字。网页里的「跟随键鼠」只响应当前页面的输入。演示动画使用预设的按键序列。

Windows 版按当前显示器映射指针位置，检测到新的输入时检查是否还有按键按下。关闭字母显示后只区分按下和松开。只有启用字母显示并通过焦点检查，才会向画面发送具体的 A–Z 键位。可识别的密码框、无法及时确认的焦点控件以及 Ctrl、Alt、Win 组合键会跳过字母显示。应用无法识别所有敏感场景，输入隐私信息或共享屏幕前请关闭字母显示。程序不读取输入框文本或剪贴板，不保存按键历史。极短的敲击可能在两次采样之间完成而没有显示。

## GIF

[动图包说明](animations.md)列出了 15 个日常场景、22 个透明底动作和 20 种换班。打包时每种换班只保留一份。导出目录还会为每只生成常用的入场、退场和控鼠副本。

| 目录 | 内容 |
| --- | --- |
| `dist/gifs/<角色>/idle.gif` | 正面待机，8.8 秒 |
| `dist/gifs/<角色>/typing.gif` | 交替拍键，5.2 秒 |
| `dist/gifs/<角色>/mouse.gif` | 隔空控鼠，含预设移动轨迹，5.2 秒 |
| `dist/gifs/<角色>/enter.gif`、`leave.gif` | 入场或退场，每段 8.4 秒 |
| `dist/layers/<角色>/` | 透明待机、敲键、控鼠和移动，384 × 352 |
| `dist/layers/pomeranian/greet.gif`、`exit.gif` | 博美单独的招手和退场动作，透明底 |
| `dist/exchanges/<离开者>-to-<接班者>.gif` | 两只宠物完整交接，768 × 432，8.4 秒 |
| `dist/hover/<角色>-hover.gif` | 透明控鼠的兼容副本 |

`collie` 是边牧，`shepherd` 是德牧，`westie` 是西高地，`rabbit` 是好运兔，`pomeranian` 是白博美。

GIF 自身播放预设帧。需要实时跟随时，将透明 GIF 放在 768 × 432 画布的 (192, 0)，把鼠标作为单独图层移动。鼠标中心横坐标为 136 到 214，纵坐标为 327 到 379。桌宠程序与 GIF 共用同一套动作数据。

## 录像与抠像试片

可选命令 `npm run walkthrough` 会生成 `dist/Di~~-Walkthrough.mp4`，包含 9 个章节。画面和右键菜单来自本地构建的 EXE。使用预设键鼠指令，后期合成演示背景、指针、摆放和字幕。录制时不采集用户桌面、键盘输入或音频。

可选命令 `npm run typing` 会生成 `dist/Di~~-Typing-720p.mp4` 和同名 GIF。兔子敲键近景长 8.8 秒，每秒 50 帧，使用 27 次预设按键演示单击、快速连打和停手。

运行 `npm run cutout` 会把本地兔子前爪动作录成 4 秒绿幕视频，再从视频提取 720 × 960 的透明 WebP 和 GIF，保存在 `dist/studio`。如有同角色、同构图的 3:4 绿幕视频，可运行 `npm run cutout -- "视频路径.mp4"` 按原帧率处理前 4 秒。

### 五只的动画素材

[原片清单](../art/seedance.json)列出 18 组绿幕参考图和视频。每条均使用 Seedance 2.5 Flash 720P，时长 4 秒，24 帧/秒。边牧、德牧、西高地和兔子各有敲键、控鼠、走路三条原片。

白博美单独使用六条原片。待机、敲键、控鼠和招手用 960 × 960 的方形画幅，滑入和退场用 1280 × 720 的横版画幅。`tools/pomeranian.cjs` 去掉画面边缘裁切的帧，把滑行位移交给换班时间轴。控鼠时只调整活动爪的方向，发卡固定在画面右上方。

兔子走路使用 31 帧。制图脚本 `tools/rabbit-walk.cjs` 逐帧读取眼睛、拉链和耳尖的位置，按这些位置重画头部和羽绒服，保留原片里的脚步与落地位置。

`npm run pack` 直接使用入选素材。只有需要重新抠像时才需要把原片包里的 `studio` 目录放到 `dist` 下，依次执行以下命令。这些步骤会重建动作图集和敲键选帧。

```powershell
node.exe tools/take-key.cjs
node.exe tools/take-cels.cjs
node.exe tools/dog-taps.cjs
node.exe tools/pomeranian.cjs
npm.cmd run pack
npm.cmd test
```

### 兔子敲键试片

打开 `dist/studio/Di~~-Seedance-720p.html` 可对照四拍版和原片动作。暂停后拖动时间轴，切换版本会保留时间点。「透明底」可以切换网格、深色和浅色。「试敲」只响应当前页面内的字母键，也可以点击 D 和 I 两个按钮。试片和正式版桌宠分开运行。

本次 2.5 Flash 绿幕原片为 `dist/studio/Rabbit-Seedance-720p.mov`，竖版 834 × 1112，24 帧/秒。原片前段长时间停留，随后抬爪三次。四拍版从原片截取画面左侧的第 41、69、81 帧和右侧的第 55、56 帧（从 0 计数），调回原画的衣服和爪子颜色，合成到正面待机原画上。打字节奏和眨眼在本地编排。

| 文件名（均在 `dist/studio` 中） | 用途 |
| --- | --- |
| `Rabbit-studio-cutout.webp` 和 `.gif` | 原动作抠像，720 × 960 |
| `Rabbit-four-taps.webp` 和 `.gif` | 四拍循环透明图层，720 × 960 |
| `Di~~-Seedance-720p.mp4` 和 `.gif` | 四拍版键盘预览，1280 × 720 |
| `Di~~-Seedance-original-720p.mp4` | 原动作键盘预览，1280 × 720 |

正式版使用的选帧保存在 `assets/sheets/tap_rabbit.png`。`npm run pack` 会直接从这张图重建 12 种左右爪组合，日常构建无需原视频或云端账号。

如需重做试片，先运行 `npm run cutout -- dist/studio/Rabbit-Seedance-720p.mov` 导出原动作，再运行 `npm run seedance` 导出四拍版和离线预览，并更新正式版的选帧素材。后者的选帧和袖口位置仅适用于本条原片。两条命令均在本机运行，需要 FFmpeg 和 ffprobe，不消耗云端积分。

## 从源码构建

网页直接打开即可。只有重新打包、跑测试或导出动图才需要 Node.js 和 npm。这里用 Node.js 20.20、FFmpeg 和 Windows PowerShell 验证。首次构建 Windows 版会获取指定版本的 WebView2 SDK 并校验 SHA-256。

| 命令 | 结果 |
| --- | --- |
| `npm ci` | 安装开发依赖 |
| `npm run pack` | 从原画构建透明图集和坐标 |
| `npm test` | 检查换班、脚底固定、眼周毛色、播放和输入 |
| `npm run render` | 更新封面、合照、校对图和演示 GIF |
| `npm run portable` | 生成单角色离线预览 |
| `npm run motion` | 生成五只同屏的交互预览 |
| `npm run gifs` | 导出五只的日常场景、透明图层和换班动画 |
| `npm run verify:gifs` | 解码校验导出的 GIF 和演示图 |
| `npm run windows` | 构建单文件 EXE 和 Windows 解压版，运行隐藏窗口测试 |
| `npm run mac` | 生成 `dist/Di~~-macOS-universal.zip`，在 Mac 本机构建时会验证签名并运行隐藏窗口测试 |
| `npm run typing` | 从已构建的 EXE 录制 720p 兔子敲键视频和 GIF |
| `npm run walkthrough` | 使用已构建的 EXE 录制完整流程，需要 FFmpeg |
| `npm run archive` | 导出 GIF、构建 Windows 版后打包成品。如有同名演示视频则一并收录 |
| `npm run archive -- -IncludeSources` | 附加导出独立的 18 条原片及绿幕参考图压缩包 |
| `npm run cutout` | 本地录制绿幕试片，抠像并核对透明度 |
| `npm run seedance` | 用已下载的兔子原片生成四拍动作和离线试敲页 |

在 Mac 上构建需要 Xcode 命令行工具和 macOS 13 或更新的 SDK。在其他平台交叉编译时需要 Python 3、Zig 0.14.1、rcodesign 0.29.0，并将 `SDKROOT` 指向解压后的 macOS SDK。可用 `MAC_PYTHON`、`ZIG` 和 `RCODESIGN` 指定工具路径。交叉编译只检查文件结构。解压后，在 Mac 终端可用 `"/Applications/Di~~.app/Contents/MacOS/DiDi" --smoke-test` 检查 WebKit 加载和动画响应，测试不会更改登录项。

绘制素材和选帧说明见[原画记录](../art/production.md)。项目沿用 [Clack Clack](https://github.com/Chingyim/Clack-Clack) 的键鼠桌宠和换班创意，原项目注明灵感来自[米粒的桌宠作品](https://v.douyin.com/m3M7uIbyQx0/)和 [DJPet](https://github.com/buyicxp/DJPet)。
