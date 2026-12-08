# 13 · 当前交接

更新：2026-12-08。后续 agent 先读本页和 [07](07-BACKLOG.md)，其余按任务读取 [文档索引](README.md)；不要遍历归档或整份验证 JSON。源码根为本 checkout，规则见 [AGENTS.md](../AGENTS.md)。

## v0.2.1 · 保存缓存保留标记（2026-12-08）

保存整段冻结缓存或选区时，点标记、循环、名称和备注随新会话保存。选区按新文件零点换算，结束帧处的点排除，跨边界循环保留交集。录音原始 WAV 与自动成品共用标记，重采样按帧率换算。恢复后的标记按实际写入前缀裁切。旧会话沿用原标记存储。

本地通过便携与原生测试 415/415、类型检查、独立工程检查、完整和生产 npm 审计、安全门禁、包审计 5/5 及打包启动和重启。使用 Windows 实际监听、快捷键、保存缓存按钮和录音库重开路径，核对整段、选区、备注显示、跳转、44.1 kHz MP3 和 48 kHz AAC，以及从成品编辑备注后原始 WAV 同步。此轮实机使用 48 kHz 源，没有重跑 96 kHz 硬件及正式发布验收。

本地便携包为 `dist-trace/0.2.1/Trace-0.2.1-Windows-x64.zip`，SHA256 `923f8de8cb3b324157992d32a478552fe8f0f7cde6625f6cc187711b6dd82f5a`，展开入口为 `dist-trace/0.2.1/win-unpacked/Trace.exe`。快速上手 PDF 已逐页核对。GitHub 交付分支为 `recorder/dev`，正式发布另行安排。

下一轮建议先验证真实长录音的复核体验，再评估按名称与备注搜索、按时间顺序浏览及快捷定位。

## v0.2.0 · CI #58 依赖修复（2026-12-08）

[CI #58](https://github.com/Sceneryyyy/Trace/actions/runs/47775636333) 的 Portable 和 Windows 两条任务都在 `check:security` 因已记录的完整 npm 审计告警失败。Windows 在此之前通过了 19 项原生测试。更新 `cross-spawn` 7.1.2、`@electron/asar` 4.3.4、`glob` 14.0.8 和 `temp` 使用的 `rimraf` 6.1.4。当前锁文件的完整和生产 npm 审计均为 0，继续由原有门禁验证。产品版本仍为 0.2.0。

本地从锁文件重新安装并通过安全门禁、类型检查、独立工程检查、便携测试和 Windows 打包、审计、启动与重启检查。新的本地运行目录为 `dist-trace/0.2.0-ci58-fix/win-unpacked/`。

[CI #59](https://github.com/Sceneryyyy/Trace/actions/runs/47983043584) 的 Windows 通过，Portable 已通过 npm 门禁、原生检查和响度比对，随后主题测试误点隐藏的「应用目标」。已将测试定位到可见的全局「应用设置」，同时修复浏览器测试数据的 Windows 路径。Renderer、录音库、工作台、P0/P1 浏览器测试在本地均通过，后续以 GitHub 同提交验证为准。实机及发布验收继续跟踪。

[CI #60](https://github.com/Sceneryyyy/Trace/actions/runs/47984785620) 的 Windows 通过，Portable 在 React 订阅用例启动 Chromium 时超时。订阅用例现与其他浏览器测试共用启动逻辑，等待 CDP 页面就绪，启动失败可用独立新配置重试一次，并保留错误日志。五套本地 Chromium 用例已通过。

## v0.2.0 · 产品版本基线（2026-12-07）

用户将包含实时与文件标记、后台快捷键、1–600 秒缓存和新版设置入口的当前工作版本定为 v0.2.0。`package.json` 提供应用和构建的统一版本 `0.2.0`。后续以三段版本号交付，发布标签形如 `v0.2.0`。兼容修复增加修订号，功能迭代增加次版本，测试进度记录在发布说明中。历史预览包按原版追溯。

本地 Windows x64 入口为 `dist-trace/0.2.0/win-unpacked/Trace.exe`。`Trace-0.2.0-Windows-x64.zip` 与展开目录的 115 个文件逐项哈希相符，150321141 字节，SHA256 `aa4360ec335338ce23208869beff0ab21716ac0c18a0988864a299acc4c45c66`。应用与包元数据 `0.2.0`、Windows ProductVersion `0.2.0` / FileVersion `0.2.0.0` 已核对。类型检查、便携测试 345/345、浏览器界面检查 12/12、独立工程门禁、包审计 5/5 和启动及重启检查通过。原生 DLL 沿用上一轮构建，未重跑硬件验收。配套 PDF 为 `output/pdf/LeoMoon-Trace-Quick-Start-0.2.0-zh-CN.pdf`，以 `tools/docs/build-release-quick-start.py` 生成，已渲染检查两页。

本轮只更新了锁文件根版本字段，依赖图保持原样。完整 npm 审计报告 11 项（10 moderate、1 high），生产依赖审计报告 0 项，完整审计门禁仍失败。证据已绑定当前锁文件。本次源码交付分支为 GitHub `recorder/dev`，Windows 便携包保存在本地，GitHub Release 和 `v0.2.0` 标签待正式发布。下一步按用户安排手测，正式发布前处理完整依赖审计和发布验收项。

## preview.37 · 右上角与目标入口（2026-12-07）

工作台右上角显示采集状态和「设置与帮助」齿轮，移除开发预览字样和单独的目标按钮。测量目标合入设置的「目标」分类，保留目标监看条的快捷入口。点「应用目标」后留在该分类显示保存结果。

Windows x64 测试版为 `dist-trace/preview.37-header-settings-r2/win-unpacked/Trace.exe`。双 TypeScript 检查、浏览器界面检查 12/12、包审计 5/5 通过。用 Windows 打包版的 M11 流程验证目标选择、保存、重启恢复及报告行为，10 项通过。截图及报告见 `artifacts/m11/ui-1796625944686/`。本轮复用已构建的原生引擎，未重跑采集设备长测。下一步是用户在常用布局下检查右上角和设置分类。

## preview.37 · 自定义标记快捷键（2026-12-07）

「设置与帮助 → 行为 → 标记快捷键」可独立设置点标记和循环标记。默认前台 `M` / `Shift+M`，可选择全局注册。全局按键由主进程完成打点，从当前实时可冻结范围或文件回放位置取采样帧，带选区时可打循环标记。注册冲突保留旧设置，启动时冲突会保留前台快捷键。退出释放本应用注册的组合。

Windows x64 本地版为 `dist-trace/preview.37-marker-shortcuts/win-unpacked/Trace.exe`。双 TypeScript 检查、便携测试 345/345、浏览器界面检查 12/12、包审计 5/5 通过。打包版验证另一进程预先注册组合时显示冲突并保留原配置，Trace 最小化时后台实时打点和冻结选区循环标记均成功，受控前台窗口未收到这两个全局按键，重启后组合重新注册。见 `artifacts/marker-shortcuts-1796625309355/report.json`。复用已构建的原生引擎，未重跑实机音频长测。下一步用用户实际运行的软件和常用键位验收。

## preview.37 · 可调实时缓存时长（2026-12-07）

「设置与帮助 → 录音与保存」提供实时缓存时长，默认 60 秒，接受 1–600 秒整数，保存在本地设置，下次开始监听时生效。PCM、质量标志、计量记录按实际采样率和配置容量保留，实时标记随原生可冻结范围滚动。显示窗仍为 5–60 秒，打开缓存可查看全长。冻结整段或选区均可通过原有保存入口生成独立录音。录音中的独立即时缓存仍是 60 秒。

Windows x64 本地测试版为 `dist-trace/preview.37-configurable-cache-r2/win-unpacked/Trace.exe`。双 TypeScript 类型检查、便携测试 344/344、原生 CTest 19/19、原生及媒体测试 69/69、浏览器界面检查 12/12、包审计 5/5 通过。600 秒、96 kHz 双声道合成数据覆盖缓存回绕、最早与最晚 PCM、历史和质量，原生冻结操作本次测得 117 ms。另验证了 61 秒 WAV 的精确保存帧数和 600 秒快照尾部选区的保存口径。

Windows 打包版回读 600 秒设置，并在实际 48 kHz 双声道系统回环中冻结 2,985,120 帧，早于 62 秒的标记可定位，打开前后掉帧计数均为 0，且未写录音文件。证据为 `artifacts/configurable-cache-1796615374637/report.json`。完整 10 分钟实机连续监听、其他设备及低内存环境尚未压测。下一步可用目标设备接近满缓存时人工验证回听与保存。

## preview.37 · 实时监听与缓存标记（2026-12-07）

实时监听中按 `M` 或点「＋ 点标记」立即打点，可给最近一枚补名称与备注。打开缓存或从波形进入历史时，仍在原生可冻结区间内的标记映射到该快照的采样帧，并在标记轨显示。可从标记定位、回放并编辑冻结快照里的标记。实时标记留在内存，随最多 60 秒的缓存滚动，按设备、采集轮次、计量轮次与采样率隔离。冻结后的编辑随快照释放，保存为独立录音后沿用文件的持久化复核标记。

本地 Windows x64 测试版为 `dist-trace/preview.37-live-markers/win-unpacked/Trace.exe`。双 TypeScript 类型检查、便携测试 343/343、浏览器界面检查 12/12、包审计 5/5 通过。Windows 打包版实测实时快捷键、添加备注、波形检查和打开缓存两种入口、标记精确定位及 WASAPI 回放推进，确认未产生录音或持久标记文件。证据见 `artifacts/live-markers-1796614719028/report.json`。复用已构建的原生引擎，未重跑原生全套和设备长测。下一步用实际监听素材人工验收。

## preview.37 · 可编辑的时间轴标记轨（2026-12-07）

在 `80c4c91` 上更新文件标记轨。整段音频有横向刻度和对齐网格，点位与循环区间直接显示名称、备注，重叠卡片自动分行。点击文字在轨道下方编辑名称、备注与时间，循环标记分别编辑起止。保留 `M`、`Shift+M`、静默定位和循环试听，继续使用已有 `markers.save` 和标记元数据格式。

本地 Windows 测试版为 `dist-trace/preview.37-marker-track/win-unpacked/Trace.exe`。通过 TypeScript 类型检查、便携测试 342/342、浏览器界面检查 12/12、Windows 包审计 5/5。用合成 WAV 在打包版实测点标记改名、移动、保存备注、创建循环标记、重启回读和定位。轨道截图见 `artifacts/marker-track-1796613591279/marker-track.png`。本轮复用上一轮本地构建的原生引擎，未重跑原生测试或实录、试听。下一步用用户录音核对标记轨的可读性、编辑和循环试听。

## preview.37 · 本地 Windows 人工测试版（2026-12-07）

从 GitHub `recorder/dev` 的 `80c4c91` 构建 Windows x64 测试版，含时间轴一键标记。应用与原生引擎使用 Electron 42.11.18 重新构建，打包时复用经项目工具校验的锁定 FFmpeg 运行时。启动文件为 `dist-trace/preview.37-local-80c4c91/win-unpacked/Trace.exe`。同级 ZIP 有 115 个文件，共 150310573 字节，SHA256 为 `12eeb31ddbb7806e38ff4a9bfbf99a8e85c47a5622a33c0b48dac69f93417a1e`。

双 TypeScript 类型检查、便携测试 342/342、原生 CTest 19/19、包审计 5/5 和 ZIP 完整性检查通过。成品启动、加载包内原生模块和重启后恢复设置已验证，见 `artifacts/release/package-load.json`。该本地构建未签名。下一步由用户人工验证真实录音和回放，以及时间轴 `M` 点标记与 `Shift+M` 循环标记。

## preview.37 · GitHub CI 修复分支（2026-12-04）

- [CI #50](https://github.com/Sceneryyyy/Trace/actions/runs/47080289028) 的 portable 门禁既有过期锁文件 hash，新的全量审计也实际报告了 12 项。修复分支将 Electron/SDK 同步至 42.11.18、Vite 至 7.3.8，并对受影响的间接构建依赖做限定升级。全量及 production registry 审计在新锁文件上均为 0，历史 Windows/组件验收记录不代表新版本。
- CI #51 portable 已通过；Windows 在获取 SDK 时发现 node-gyp 13.1 与已修复安全公告的 tar 8 流式解包调用不兼容。保持 tar 8 和原审计门禁，改为先校验官方固定 Electron 头文件压缩包，再交 node-gyp 从文件解包；另外核对安装后的 Windows x64 node.lib 哈希。
- Windows 标准 CI 在 codec 缓存未命中时，可从 [原始验证候选](https://github.com/Sceneryyyy/Trace/actions/runs/38099859270/artifacts/11688230696) 还原精确锁定的运行时。先校验整个归档，再只取固定的成员，复用原有二进制、报告、配置、系统输入、许可与源码验证。保留 source-only 的实际编译门禁；没有把新编译器声明为旧编译器，也未更改 codec 锁。
- 此为临时冷缓存恢复路径，历史附件有效至 2027-01-09 00:51 UTC。到期前应将经核验的同一运行时与出处保存到经批准的持久构建存储，或在受控 Windows 工具链上重新构建并完整更新证据链，不依靠 Actions 缓存永久保留。附件不可下载时仍尝试原锁定源码构建。
- 这是 CI 修复，不是公开发布或双机验收。新版 Electron 的 Windows N-API/媒体回归以修复分支真实 CI 为准；尚未证明源码可在滚动更新的 Windows 镜像上重建。preview.37 的匹配版 PDF、签名和实机门禁不变。

## preview.37 · 单个共享会话上限 2 GiB（2026-12-03）

按用户要求，单个 `.tracecapture` 的归档本身及解包后的总字节数（含清单）分别最多 2,147,483,648 字节。音频或 FFT 已超限时提前停止；生成数据和写 ZIP 时逐批检查，超限不会发布未完成的包。打开时先检查归档长度和清单申报总量，再创建解包目录。本机录音、分析缓存及操作所需的工作副本空间按现有流程计算。格式版本仍为 1，preview.36 的未超限会话仍可按相同格式读取。见 [96](96-TRACE-CAPTURE.md)。

Windows x64 验收包为 `dist-trace/preview.37/Trace-0.1.0-preview.37-Windows-x64.zip`，150266496 字节，SHA256 `ec15e13bc4dc687ba90196620d7ed0ff003a258ac8e49a2155866039e7980412`，115 个成员逐项与解包目录校验通过。两套类型检查、应用构建、portable 339/339、独立工程门禁和包审计 5/5 通过。实际打包版复跑含音频和仅分析会话，恢复选区、WASAPI 播放及读出 15–18 秒频点通过，见 `artifacts/capture/ui-1796291322558/report.json`。边界测试覆盖等于上限、超出 1 字节、清单计入总量，以及用 2 GiB + 1 字节的 Windows 稀疏文件验证超限归档在 ZIP 解析前即被拒绝。未生成实际填满 2 GiB 的媒体会话、未重跑 native 或硬件长测。验收包未签名，构建时的源码为 a32f88e 基线加本轮改动。此包保存在本地，未作为 GitHub 附件发布。下一步为用户在实际两台 PC 上验收。

## preview.37 基线 · 时间轴 Tag（功能分支，2026-12-04）

用户确认完整分享会话继续打包整段，不做含音频选区裁切。新增工作台点标记 M、区间循环标记 Shift+M、整段标记概览、直接打开名称及注释管理；标记沿用原有版本和内容指纹。读入的完整分享会话可定位与循环试听，保持只读；不引入后台全局捕捉或在录音中打标。真实 Windows 回放与双机复验尚待运行，不混入 CI 修复分支。

## preview.36 · 可分享的 Trace 会话验收候选（2026-12-03）

用户授权开发单文件会话。回放后的“报告 → 测量报告 → 录音会话”可导出 `.tracecapture`。含音频版通过 PCM 分段恢复原文件时间轴、游标、时间窗、选区和复核标记，可回听及重新分析。仅分析版支持整段和选区，随包保存逐时间、逐频点的左右声道数值，另附波形、响度、目标和测量事件表。接收方在“音频文件 → 打开 Trace 会话”打开，也支持拖放和启动路径。包使用 ZIP/ZIP64，每成员记录字节数及 SHA256；保存时不覆盖已存在文件。格式及 Agent 示例见 [96](96-TRACE-CAPTURE.md)。

Windows x64 验收包为 `dist-trace/preview.36/Trace-0.1.0-preview.36-Windows-x64.zip`，150265772 字节，SHA256 `64711121d91ec9d584981a4be73fea49f60d3aca6a4a34180e898598c0549439`，115 个文件与解包目录逐字节对应。程序来自当前未提交工作树，基于 `a32f88e`；原生模块沿用 preview.35 IT1 的同哈希构建。已复核已发布 IT1 本地完整包哈希仍匹配原记录。preview.36 未签名、未提交、未推送、未发布 GitHub 附件。

已跑两套 TypeScript 类型检查、AppBuild、portable 337/337、native/media 68/68、打包审计 5/5、ZIP 逐文件哈希核对。实际 Windows 打包版使用三个全新隔离配置通过完整导出、移走源 WAV 后从包打开、恢复游标/时间窗/选区和标记、真实 WASAPI 播放时钟推进、导出 15–18 秒仅分析包、只读声谱数值查询。Python 标准库独立验证两份包内成员哈希并复算主峰，测试素材左声道约 1008→3000 Hz，右声道约 1992 Hz。证据为 `artifacts/capture/ui-1796284417840/report.json` 与同目录截图和两份合成素材会话包。

全量 npm 审计与相同日期的 `a32f88e` 基线均报 12 项公告，涉及 Electron 和构建依赖等，生产依赖审计为零。正式发布安全门禁仍开放。未在第二台物理 PC、干净 Windows 或非 NTFS 导出目标验证，未重新进行硬件长测。下一任务由用户在其两台 PC 用实际录音验收；如有可复现反馈，针对该路径修复后另发候选。

## IT1 接续核对（2026-12-03）

核对时 `recorder/dev` 工作区干净，本地 HEAD 与 GitHub 远端均为 `a32f88e`。IT1 标签仍指向 `3cbb4ce`，GitHub 预发布页与附件列表可访问，本地完整测试包 SHA256 与发布附件页列出的摘要一致。GitHub 未发现开放 Issue，本轮也未收到具体缺陷反馈。旧同步备份 `local-before-github-sync-20261019` 仍在。

本轮只核对仓库与发布身份，未重新构建、运行产品测试或复验硬件。IT1 继续冻结，下一步优先处理具体反馈。若暂无反馈，等用户选定干净 Windows 短流程回报的整理，或组件分发证据核对，再继续推进。

## IT1 GitHub 预发布已发布（2026-11-04）

首页预览图按用户要求换为其提供的两张 PNG：`docs/assets/readme/workbench-green.png` 为主图，蓝色图放在可展开预览中。原图不修改，来源说明见同目录 README；移除首页对旧模拟图的说明，历史图片保留供其他文档使用。此变更仅涉及文档与截图，不改变 IT1 发布附件或验收结论。

同日按用户要求重写根 README 为产品首页：突出用途、主要能力、音频格式与下载上手，接入 IT1 Release；历史版本、合并/CI 统计及验证过程通过文档入口查阅。保留 LeoMoon/TRACE 品牌、示例图的模拟信号标识及 Prism 许可/来源；同步使用说明开头的适用版本和下载入口，避免引导到历史包。此轮仅文档调整，未改产品或已发布附件。README/使用说明的 30 个本地链接与图片路径、文中 npm 命令及差异空白检查通过；默认分支已核对为 recorder/dev。未重复产品构建或音频测试，下一步继续回收 IT1 用户反馈。

用户授权将测试包发布到 GitHub。已发布 [Trace preview.35 · Internal Test 1](https://github.com/Sceneryyyy/Trace/releases/tag/v0.1.0-preview.35-it1)，Release ID `433497209`，tag `v0.1.0-preview.35-it1` 指向原程序基线 `3cbb4ce1be74922e3ed0deb45f20091bc10092a2`，`prerelease=true`、`draft=false`，未设为最新正式版。

附件为原 IT1 完整测试包及其 `.sha256.txt`；174241738 字节，SHA256 `2e2548e16ae2cc41ce9bfa0ad204ce0e60184c4ec607bf3e9e85aac5d756bb11`，GitHub 返回的附件大小/摘要与本地一致。没有重新打包或改写 10 月 28 日的交付身份。Release 包含使用步骤、变更、验证边界、已知限制和反馈入口；公开仓库的附件可公开下载，但仍只标记为预发布测试构建，不代表正式发布门禁关闭。未发送邀请，下一步由用户安排测试者并回收反馈。此前“未公开发布”表述保留为当时历史状态。

## 功能冻结，进入小范围正式内测 IT1（2026-10-28）

用户确认冻结本轮功能并推进已知问题处置、验证分工和可追溯测试包。程序基线固定 `3cbb4ce1be74922e3ed0deb45f20091bc10092a2`，preview.35 / Internal Test 1。只按反馈处理缺陷，不自动启动新功能或长测。heartbeat 保持暂停。

交付目录 `dist-trace/internal-test-1-20261028/`；程序 ZIP SHA256 `23559f67dbf4d464918b50984d393fbf504797a95e80ebe0bb80cc0c44defa0c`。独立构建目录 `dist-trace/preview.35-internal-test-1/win-unpacked/Trace.exe`。重新 AppBuild/打包，portable 334/334、两套类型检查、包审计 5/5、加载/重启 3/3、实际短录/回听/导出/重开 8/8、ZIP 110 文件逐项核验通过；原生引擎沿用此前哈希，源码未变，没有重编原生引擎或重复两小时。匹配项目源码/FFmpeg/LAME 源码、清单/校验值与脱敏摘要随包。

详见 [95](95-INTERNAL-TEST-1.md)，测试者从 [开始说明](internal-test/START-HERE.md) 进入；已知质量限制、用户设备矩阵、反馈模板均已落地。历史估算静音、资源变化及首次 CDP 失败继续保留；其他硬件验收交用户，未知不计通过。干净 Windows 首轮通过前不扩大邀请；未签名，不代表公开测试或正式发布。未发送邀请/公开发布，下一步由用户安排测试者并回收反馈。

完整交付包 `dist-trace/Trace-preview.35-IT1-Test-Kit.zip`，SHA256 `2e2548e16ae2cc41ce9bfa0ad204ce0e60184c4ec607bf3e9e85aac5d756bb11`，174241738 字节；23 个条目逐项校验通过。源码仅提交内测安排与材料，程序/源码归档及测试录音均不提交 Git。本文档提交与程序基线分开记录，不能因后续 HEAD 改变重写已交付的包身份。

## 本地增量提交交付（2026-10-21）

用户已授权按需提交及推送本轮本地增量，目标为 `origin/recorder/dev`。按功能拆分频谱/声谱显示、录音库识别、设备摘要与统一设置、打包修正、稳定性工具与验收记录；本地录音、构建包和 acceptance 原始产物不纳入源码提交，旧同步前 stash 继续保留。提交前重新运行 portable 334/334、前端与 Node 两套 TypeScript 类型检查、变更 JS 脚本语法及 diff 空白检查，均通过。未重启硬件长测或重新构建产品包；既有包的来源/hash 保持原记录，源码提交不改变包身份。下方“未提交/推送”均为当时历史状态，当前交付以 Git 分支记录为准。

## 本轮收尾，等待用户反馈（2026-10-21）

用户确认“人工听感通过，其他待验证交由用户验证，收到反馈再改吧”。人工听感记为用户验收通过；未补充具体设备、素材或逐项听测记录，不扩大验收范围。其余未覆盖项目保持待验，由用户后续验证；本轮不再主动追加测试或修改，收到反馈后按实际问题推进。heartbeat `trace` 保持 PAUSED。既有估算静音、资源变化和失败证据继续保留，不视为全部发布门禁关闭。详情见 [94](94-WINDOWS-FIRST-RETEST.md)。

## 两小时实机长测完成（2026-10-19 19:14）

`artifacts/acceptance/machine-1792400235856/report.json` 与 `reopen-verification.json` 均通过：10 分钟监测无写盘、Realtek 48 kHz 双声道 WAV24 连续 7200.038979 秒，accepted/written/start-end/reopened 均 345601871 帧，正常停止/重启分析/定位及 RIFF/ffprobe/SHA256/静音与测试音检查完成。19:10:17 程序正常收尾，19:14 独立校验完成。heartbeat `trace` 已暂停，无残留测试程序、未提交/推送。

限制：录音固定 12431 帧（0.258979 秒）估算静音，continuity 正确为 estimated-silence，不能称逐帧实采；239 个录音样本 droppedFrames/timestampErrors/overlapEvents 均 0。进程树 private 约 446–527 MiB、首/末约 516/451 MiB，句柄 2367→2368，未见持续私有增长；working set 586→909 MiB 上升，未声称所有资源稳定。详细证据/原始失败保留见 [94](94-WINDOWS-FIRST-RETEST.md)。关闭本环境的两小时录音/重开子项，DATA 物理故障与设备/听感/更多 GPU/DPI 门禁仍开放；RME 真实 96 kHz 短采集已过，但不代表 96 kHz 长测。

## 重启后恢复：连续两小时长测启动记录（2026-10-19 16:57，已完成）

用户已明确“重启完成，继续测试”。旧恢复录音再次实际重开、全分析与三点定位通过；新的唯一运行目录 `artifacts/acceptance/machine-1792400235856/`，启动于 16:57:15，10 分钟 Realtek 48 kHz 预检后完整录音 7200 秒，预计 19:08 后收尾。日志 `artifacts/acceptance/machine-resumed-console.log`，资源 `process-resources.json`；heartbeat `trace` 已 ACTIVE，每 15 分钟安静检查并最终校验/回填。旧 39 分钟不累计为连续两小时。

重启后 RME 当前真实 mix format 为 96 kHz；短采集 1381440 帧、WAV24 头/ffprobe/hash 与实际来源一致，录音估算帧 0、无录音缺口；`artifacts/acceptance/rme-1792400210927/source-verification.json`。设备矩阵只补上该短采集，不代表真实 44.1 kHz、96 kHz 长测/切换/拔插等通过。详情 [94](94-WINDOWS-FIRST-RETEST.md)。

**暂停安全方式已修正并实测**：在当前运行目录创建 `pause-request.json`，控制器按秒检查并正常停止 REC、完成文件/重开检查后返回 paused。`machine-1792400221173/report.json` 验证写入/接收/重开均为 157078 帧。不得再终止控制 Node 进程，否则 Windows 可能连带终止录音进程。未修改产品包，无提交/推送。

## 之前按用户要求暂停的记录（2026-10-19 15:15）

用户要求停止两小时测试、检查当前情况、重启后继续。heartbeat `trace` 已 PAUSED，测试进程均停止。停止控制 Node 时 Windows 连带终止其子进程，未能正常 REC 收尾；已说明操作失误，原始文件保留并通过产品恢复流程另存。恢复 112628058 帧 / 2346.417875 秒（39 分 6.4 秒），超过最后观察已写帧；文件头/ffprobe/帧数/SHA256/静音与测试音校验通过。`artifacts/acceptance/machine-1792391147536/report.json` 为 paused，未知尾部 true，take recovered/gaps，不得改为连续两小时 PASS。详情见 [94](94-WINDOWS-FIRST-RETEST.md)。录音期间 droppedFrames=0，进程树 private 约 428–437 MiB，无持续增长趋势，仅覆盖本段。

下一步等待用户重启后明确恢复。先重开本段恢复音频，再新建独立目录重新做连续两小时，旧 39 分钟只作阶段证据；不得在暂停期间自动重启。未提交/推送。

## 首轮 Windows 实机复验与长测启动记录（历史过程，现已暂停）

用户结束本轮界面调整并选择完整 2 小时验证。使用下节 `device-settings` 包，在独立目录完成真实录音/三格式/缓存/60 秒历史/300 次 seek/多轮循环/数字回环/故障恢复/WebGL 专项，详情及本地报告路径见 [94](94-WINDOWS-FIRST-RETEST.md)。strict native/media 68/68、CTest 19/19；最大设置实际 paint 213 次，p95 82.8 ms；回环时钟偏差 2.1782 ms。修改仅验证工具和文档，没有替换产品包或提交/推送。

首次监测预检约 5 分钟 CDP 超时，证据保留；旧导航脚本因 `.asset-format` 已移除而未完整通过。当前长测 `artifacts/acceptance/machine-1792391147536/` 于 14:25:47 重启，10 分钟无写盘监测 + 7200 秒真实 Realtek 录音，预计 16:36 后收尾；`progress.json`、`process-resources.json`、`artifacts/acceptance/machine-console.log` 为运行证据。尚未完成，不能写 DATA 已关闭。自动 heartbeat `trace` 每 15 分钟安静检查，结束校验文件并回填文档、停用自身；下一 agent 不要重复启动长测或关闭该实例。真实 96 kHz、物理设备故障/断电/满盘、干净 Windows、物理 DPI 和听感仍未验。

## 最新本地验证构建：设备信息与统一录音设置（2026-10-19）

上下文左侧入口直接显示所选设备端点名、硬件名、声道和采集精度，点击仍进入采集设备选择。右侧录音格式与采样率改为只读信息；来源率与录音目标不同时分开标注，未就绪不造数。移除顶部独立录音保存按钮，保存表单并入“设置与帮助 → 录音与保存”，统一草稿/应用按钮；切分类保留草稿、关闭丢弃参数草稿，目录选择保留立即生效。录音中锁定录音表单，显示设置仍可使用。先前首次录音提示现在打开统一设置中的录音分类。

- 新入口 `dist-trace/preview.35-device-settings/win-unpacked/Trace.exe`，保留完整目录；含此前所有本地修复，仍为 preview.35 未提交增量。ZIP 150231078 字节，SHA-256 `c6436276e1a2294a6f2750f1dbcff6cb7bf6d5c504e9e3a8b017ba179b76a46e`，110 个文件与目录逐一 hash 一致。来源哈希及范围见同目录 `LOCAL-VALIDATION.json`。
- 已跑 typecheck/AppBuild、portable 334/334、实际 React/Edge 前端浏览器 11 组；实际 Electron 开发程序和新包均通过 4 组：真实设备元数据/1024/1280/1600 布局、分类草稿/MP3 应用/未应用 AAC 取消、AAC ADTS/WAV float 与头部同步、重启保存且不启动监测。最终包报告 `artifacts/m9/device-settings-1792388699853/report.json`，已查看头部及保存分类截图。
- 新包审计 5/5、实际启动/主题重启、差异空白检查通过。`artifacts/frontend/browser-report.json` 为模拟 IPC 前端报告；`artifacts/m9/device-settings-build.log`、`device-settings-portable.log`、`device-settings-package.log` 为构建日志。使用说明已更新并同步包内 README，目录与 ZIP 一致。
- 无工程阻塞。本次未修改音频/录音协议或后端，未重复 native/media/CTest/真实 REC、96 kHz 和长测。UI 探针最初未等待应用全部完成就重开、以及 AAC 选择器引号错误已修正重跑，未放宽产品检查。未改用户设置/旧包、未提交/推送/签名或触发远程 CI。
- 下一步用户退出旧程序后运行本页新入口，确认自己的设备名/详情、只读格式/采样率及统一录音设置，并继续真实录音与素材专项验收。

## 前一版本地验证构建：统计复位按钮移位（2026-10-19）

按用户截图，将底部右端“重新开始本轮响度统计”图标移至“实时”右侧、开始/停止监测左侧；仅调整 JSX 次序，原命令/禁用条件/提示/样式保持。包含下方录音目录、频谱和声谱图修复。

- 新运行入口 `dist-trace/preview.35-transport-reset/win-unpacked/Trace.exe`，保留完整目录；版本仍 preview.35，旧验证包目录保留。
- 同目录 ZIP 为 150229965 字节，SHA-256 `6ddd4cfb09c97c5af3cf4afeb632687627b9d6d55f2d09d0af2f0622184f8b7c`；`LOCAL-VALIDATION.json` 记录来源文件哈希与检查范围，`SHA256SUMS.txt` 保存 ZIP 校验。
- 已跑 typecheck/AppBuild、实际 Electron 1024/1280/1600 宽度：复位图标唯一且直接跟随实时、与监测同排、无横向溢出，待机禁用正确；已查看 1024 截图。报告 `artifacts/m9/transport-reset-1792388059066/report.json`。新包审计 5/5、实际加载/主题重启通过。
- 小布局变更未新增机械测试，未重复 portable/native/media/音频验收；上轮 portable 334/334 是移位前结果。无工程阻塞；未改变音频逻辑，未提交/推送或签名。
- 下一步用户正常退出旧程序后运行新入口确认按钮位置，并继续同一录音目录/实际素材验收。

## 前一版本地验证构建：录音库目录识别修复（2026-10-19）

修复选择混合用途录音目录时普通子文件夹被误列为损坏录音：仅普通、非链接会话清单进入读取，跳过无清单目录与可解析的非 Trace 清单，保留损坏 Trace 提示。未改动/删除用户文件。包含本页下方的频谱修复与声谱图移植，详见 [93](93-RECORDING-DISCOVERY-FIX.md)。

- 新程序 `dist-trace/preview.35-library-fix/win-unpacked/Trace.exe`；ZIP 在同目录，150229952 字节，SHA-256 `186e5c25cd653bd8aea9253ef721e00621f2e78f6cb861543f85ea5df93bc767`。110 个 ZIP 文件与应用目录逐一校验一致，身份及来源哈希见 `LOCAL-VALIDATION.json`。
- 已跑：typecheck/AppBuild、录音/恢复针对性 9/9、portable 334/334；开发程序及实际新包各通过目录识别、有效录音分析/定位、静音实际回放时钟/暂停、文件内容不变 4 组；新包审计 5/5、启动/主题保存重启及差异空白检查通过。
- 无工程阻塞。使用独立合成目录和静音回放，未在用户桌面写入/清理文件；不代表真实个人素材听感或设备/长录验收。原生代码未改，未重复 CTest/native/media 专项。未提交/推送、未签名、未触发远程 CI。
- 下一任务：正常退出旧程序后运行新目录程序，使用同一录音目录复验列表：普通 WAV 目录消失，真实 Trace 录音仍可载入/回听；外部 WAV 通过导入使用。随后继续频谱/声谱图和真实录音链路验收。

## 前一版本地验证构建：频谱低频连续性修复（2026-10-19）

已修复用户截图低于 300 Hz 的梳齿：对数轴无 FFT 点落入的像素列改为相邻线性功率插值，不再误绘至图底；保留密集区峰值、真实零功率/静音、原始 FFT 及悬停读数。包含下方声谱图三项移植，详见 [92](92-SPECTRUM-CONTINUITY-FIX.md)。

- 新程序：`dist-trace/preview.35-spectrum-fix/win-unpacked/Trace.exe`；ZIP 在同目录，150229853 字节，SHA-256 `1536f1bcb1b2e6b6fc1c65fd03c75aae9ae5b37a056407f98ae32dca1bb4cfa2`。ZIP 110 个文件逐一校验一致，来源/哈希见 `LOCAL-VALIDATION.json`。版本仍 preview.35，目录区分本地增量。
- 本次已跑：typecheck/AppBuild、针对性 13/13、portable 333/333；实际原生 FFT + Electron canvas 合成噪声，100%/150% 光栅倍率的 20–300 Hz 连续性、原始悬停及 PCM hash 通过；新包审计 5 项、实际加载/主题重启、差异空白检查通过。
- 原生/媒体/EBU 与声谱图专项是同日上一轮结果，本次未重复；真实 WASAPI/素材听感、系统混合 DPI、96 kHz 实录和长测仍待验。无工程阻塞。未关闭/覆盖用户正在运行的旧包，未提交/推送、未签名或触发远程 CI。
- 下一任务：用户正常退出旧程序后运行新目录中的程序，用同一素材和 FFT 16384 复验低频曲线、当前/平均/保持与原始频点读数；继续下方实际录音/回听和三格式复验。

## 前一版本地验证构建：声谱图三项优化已移植（2026-10-19）

基于 `d268e5b` 的 preview.35 本地未提交增量：Mel 风格频率投影、纵向 dBFS 色阶和 3D 随布局取景已移植，保留新版时间窗/视角/高级区、概览和游标。下方云端身份表仍描述已提交来源，不能把本轮本地包当作云端已测树。

- 可运行：`dist-trace/preview.35/win-unpacked/Trace.exe`，保留完整目录；ZIP：`dist-trace/preview.35/Trace-0.1.0-preview.35-Windows-x64.zip`，150229851 字节。
- ZIP SHA-256：`383b51291c0ec9acf297ecb02e6a4f09a330e72fb9e45572258c142afb1b11d8`；110 个 ZIP 文件与应用目录逐一 hash 一致。来源文件及 exe/asar/native 哈希记录于同目录 `LOCAL-VALIDATION.json`。
- 已跑：typecheck/AppBuild、portable 330/330、严格 native/media 68/68、CTest 19/19（含原始 EBU）；实际 Electron 色阶/频率/控件/3D 点查 8 组、实际 GPU 五布局、包审计 5 项、包加载/主题重启、独立工程门禁和差异空白检查通过。
- 没有工程阻塞。编码器本机源码重建被锁定编译器差异拒绝后，采用既有 CI 附件的同哈希组件并完成现行安装校验；打包版本及项目内 npm 调用已修正，见 [91](91-SPECTROGRAM-PORT-PREVIEW35.md)。
- 未跑真实 WASAPI/听感、96 kHz 实录、两小时录音、物理设备故障、系统混合 DPI/GPU 长测、干净 Windows。未签名、未生成新 PDF、未提交/推送或触发远程 CI；旧 stash 完整保留。
- 下一任务：用户运行本地新构建，复验实际素材、2D/3D 布局/色阶/拾取，以及监测→REC→停止→回听→三格式导出/重开与返回 LIVE；根据反馈修复，再按 76 推进专项和下一候选。

## 身份与同步

2026-10-19 本地同步：已从 origin 获取远程分支，并将本地 `recorder/dev` 从 `d2981fd` 快进至 `d268e5b217f4afdb82bff4ae034d434420ebe5e6`（64 个提交），与 `origin/recorder/dev` 一致。同步前的 15 个已跟踪文件修改及 7 个未跟踪文件已完整保存在 Git stash `837f14e7884c74c2a52b4a65f623b340d8fc2a7c`，名称 `local-before-github-sync-20261019`；未重新应用，避免旧声谱图修改混入最新源码。恢复前应先比较新旧实现及归档路径，不直接 pop。本次仅同步与补记，已核对远程 ref、源码树一致性和备份；未安装依赖、构建、运行产品/音频测试或打包，既有本地生成物不代表 preview.35。没有同步阻塞；下一任务按用户需要准备匹配最新源码的 Windows 构建及实机复验。本段为本地未提交记录，未推送。

| 项目 | 当前记录 |
| --- | --- |
| 源码 | `0.1.0-preview.35`，产品来源 `3e665d92f0fc95b245956347fad56e0b43707107`；实现与验收范围见 [89](89-FRONTEND-SIMPLIFICATION-ITERATION.md) |
| 分支/PR | [PR #3](https://github.com/Sceneryyyy/Trace/pull/3) 已于 2026-10-18T08:13:45Z 合入 `recorder/dev`，合并提交 `4d1fc0b89b4b1522f019490d86c42106a8a4acf3`；PR head=`1ec9585`。PR #1/#2 亦已合入，本地已快进同步 |
| 工作区 | 文档复核、71 份阶段归档与入口精简提交 `1ec9585` 已推送并合入；本次合并状态补记为文档增量，最终提交以 Git log 为准。产品代码未改，先查 git status/log 再同步 |
| 工程候选 | Windows x64 preview.31 / `2aee519` / CI `38099859270`，私有附件 `11688230696`，未签名；不是 preview.35 包 |
| 历史交付 | preview.30 / InternalTest-r3 来源 `9c1ee21`；PDF/截图各保留原版本，本轮未生成新包或 PDF |

默认开发分支 `recorder/dev` 已包含 preview.35 与文档归档。同步前检查本地修改/分叉，干净且无分叉时使用 `git pull --ff-only origin recorder/dev`；不能 reset 覆盖用户工作。

## 最近交付与验证

UI88-00～09 云端内容完成：上下文摘要/设备模态、仪器更多菜单、单版本详情、报告三分区、分类设置、A/B/3D 高级区、目标与故障分层；L86 列表规则、文件保护及既有计量语义保留。

[完整 CI 39035516698](https://github.com/Sceneryyyy/Trace/actions/runs/39035516698) 已成功：Linux/Windows portable 各 321/321；Windows CTest 19/19、原生/媒体 68/68；Linux ASan/UBSan 核心 8/8＋原始 EBU 1/1；两端适用 WAV 68/68、数值 112/112、一致性 204/204，两个多声道排除。实际 PR 测试提交 `11831764ebad1fb0be9aa6cfb2fb36e88b08b507` 与交付源码树相同（`b0d76559b16f355776f68003c5ffa9d1f63c9f7e`），两端 sourceDirty=false。

前端实际 React/模拟 IPC：frontend 11、library 13、renderer 9、P0/P1 9、selector，以及本地 60 组合布局检查通过。完整来源/分片哈希在 [frontend-verification.json](release/frontend-verification.json)，只在追查证据时读取所需字段。依赖 pin 不变，完整/生产 npm 审计在原记录日期为零；不把文档修改当作新扫描或新产品测试。

正式合并另触发 [CI 39110640618](https://github.com/Sceneryyyy/Trace/actions/runs/39110640618)（来源 `4d1fc0b`），本次补记时仍在运行，不能写为新一轮已通过；后续以 Actions 最终状态为准。

## 未关闭边界

真实 Windows 设备/听感、96 kHz 采集、两小时录音/物理故障、GPU/系统 DPI/首帧、原生对话框、独立用户及正式发布按 [76](76-RELEASE-CHECKLIST.md) 待验。macOS 仅有方案（70），R83-09/10 为 P2，未纳入本轮。源码实现/云端模拟/无声卡候选加载不能替代实机验收。

Meter v5、Session v2、Request/Reply protocol v1、文件分析 key v3 保持；修改音频/存储/接口先读 03/04/06。FFT 来源/hash/许可与数值对照保持；图标输出在忽略的 `build/trace-icons/`，品牌素材不覆盖。

## 下一会话接力

2026-10-19 声谱图移植、频谱空列、录音目录识别、复位移位及设备/录音设置调整已完成（本地未提交）：使用本页顶部 `preview.35-device-settings` 的新程序确认设备/格式信息、统一录音设置及按钮位置、复验列表和回听，然后检查低频连续性、2D/3D 实际素材与真实监测/录音链路；不要重复移植或使用旧目录中的包。专项见 [93](93-RECORDING-DISCOVERY-FIX.md)、[92](92-SPECTRUM-CONTINUITY-FIX.md) 与 [91](91-SPECTROGRAM-PORT-PREVIEW35.md)。

1. 检查目录及 Git 状态/分支，接续已合入 PR #3 的 `recorder/dev`；按用户新方向开发，不重复已完成的合并/归档。
2. 云端 UI88 已完成，不重复基线和完整 CI；有 Windows 后按 76 收集真实设备/视觉/回听反馈，下一版本范围写入 07。
3. 后续候选需绑定目标源码并补匹配的包/手册与发布证据。签名、组件分发复核和用户测试分别关闭。

构建/专项复现命令见 [09](09-WINDOWS-SETUP.md)。私有 EBU 用 `python3 references/ebu-loudness-test-set-v5/prepare.py` 还原核验；公开源码归档不含素材，强制模式缺素材须失败。`artifacts/` 原始日志、截图及本轮归档检查不随 clone 下载；旧阶段证据和历史交接统一从[归档索引](archive/README.md) 按问题查找。

本轮归档只执行迁移/引用/内容保全/阅读量检查，未重跑产品、Windows 或音频测试；检查结果见[归档记录](archive/README.md#本轮归档与验证)。
