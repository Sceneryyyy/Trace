<div align="center">

<img src="resources/trace/branding/leomoon-trace-v1.png" alt="LeoMoon 狮子月牙标识" width="96">

# LeoMoon · TRACE

**Trace 声迹 · 音频分析录音机**

Audio Recorder & Analyzer

录下系统声音，回到每个细节。

[下载 Windows 预发布版](https://github.com/Sceneryyyy/Trace/releases/tag/v0.1.0-preview.37) · [快速上手 PDF](output/pdf/LeoMoon-Trace-Quick-Start-preview.37-zh-CN.pdf) · [使用说明](docs/28-USER-GUIDE.md) · [反馈问题](https://github.com/Sceneryyyy/Trace/issues)

</div>

Trace 是 LeoMoon 系列面向 **Windows 桌面**的音频录音与分析工具。它将系统声音采集、录音、回听和测量仪器放在同一个工作台：你可以观察正在播放的声音，保存刚才错过的片段，也可以沿时间轴定位、试听和分析录音中的细节。

录音与分析在本机完成，支持离线使用。波形、响度历史与频谱视图围绕同一段声音协同工作，帮助你将听感与具体时刻的测量结果对应起来。

![Trace 绿色主题工作台：波形、响度历史、频谱与声谱图](docs/assets/readme/workbench-green.png)

*用户提供的 Trace 工作台截图，展示自定义布局与绿色主题。布局与控件以下载版本为准。*

<details>
<summary>查看蓝色主题工作台</summary>

![Trace 蓝色主题工作台](docs/assets/readme/workbench-blue.png)

</details>

## 适合用来做什么

- **捕捉系统声音与灵感片段**：录制所选播放设备的输出；即使没有提前按下录音，也能从监测缓存中保存最近的片段。
- **检查游戏音效与交互声音**：结合波形、响度、频谱和声场，检查瞬态、动态变化与立体声表现；用 Tag 记下爆音、突变或需要反复试听的区间。
- **复核配音、音乐和参考素材**：导入音频，按时间范围查看响度与峰值，通过 A/B 对比和报告记录差异。

## 主要能力

| 能力 | 可以完成的工作 |
| --- | --- |
| 实时监测 | 未录音时也能观察滚动波形、电平、响度和频谱；监测与录音分别控制 |
| 录音与缓存保存 | 录制为 WAV，或在停止后生成 MP3/AAC；监测历史在内存中保留最多约 60 秒，可显式保存缓存或选区 |
| 时间轴与回听 | 波形和响度历史共用游标；停止录音后定位回听、调整选区并循环试听，检查同一时刻的历史读数 |
| 音频测量与可视化 | Peak、RMS、True Peak，M/S/I 响度与 LRA；频谱、2D/3D 声谱图，以及立体声声场、相关度和平衡 |
| 一键 Tag | 在已打开的录音或导入素材中按 `M` 在游标处打点，拖出选区后按 `Shift+M` 保存循环区间；在 Tag 管理中补写名称和备注 |
| 分享录音会话 | 导出 `.tracecapture`；含音频版保留整段录音和标记，不会按选区裁切。收到完整会话后可定位、循环试听而不改写分享包 |
| 素材比较与复核 | 导入外部音频、A/B 参考比较、响度目标、标记与评论；导出 CSV/HTML 测量报告和 SVG/PNG 频谱、声谱图 |
| 自定义工作台 | 选择显示的仪器，调整位置与尺寸，保存布局预设，并切换仪表主题 |

监测缓存保存在内存中，只有开始录音或执行“保存缓存”时才写入音频文件。查看历史可以与录音同时进行；发声回听需先停止录音。

### 录音与导出格式

| 格式 | 位深 / 码率 | 采样率 |
| --- | --- | --- |
| WAV | 16-bit / 24-bit PCM、32-bit float | 跟随真实来源，或选择 44.1 / 48 / 88.2 / 96 kHz |
| MP3 | 128 / 192 / 256 / 320 kbps CBR | 44.1 / 48 kHz |
| AAC-LC | 128 / 192 / 256 kbps；M4A 或 ADTS | 44.1 / 48 kHz |

支持单声道与双声道。实际采集率取决于设备及系统音频格式；需要重采样或压缩时，停止录音后生成独立成品。原始 WAV 默认保留，便于继续分析和制作其他格式。

## 下载与开始使用

在 [GitHub Releases](https://github.com/Sceneryyyy/Trace/releases/tag/v0.1.0-preview.37) 获取 **preview.37 · Windows x64 预发布版**。需要旧版时，仍可下载 [preview.35 · IT1](https://github.com/Sceneryyyy/Trace/releases/tag/v0.1.0-preview.35-it1)。

1. 下载 Release 中完整的 Windows 测试包，按同页 SHA256 文件校验后解压。包内包含匹配源码、依赖源码与许可、校验清单和快速上手说明。
2. 解压其中的 `Trace-0.1.0-preview.37-Windows-x64.zip`，运行 `Trace.exe`，保留同目录配套文件。
3. 选择系统播放设备，在“设置与帮助 → 录音与保存”中检查录音目录和格式。播放一段声音，确认滚动波形和电平有响应。
4. 录音停止后，从“音频文件”打开录音。按 `M` 在游标处打点，拖出选区后按 `Shift+M` 保存循环标记，并在 Tag 管理中补写备注。
5. 需要和同事复核时，打开“报告 → 测量报告 → 录音会话”，导出含整段音频的 `.tracecapture`。单个归档及其展开内容均以 2 GiB 为上限。

> 当前提供的是未签名的 Windows x64 预发布测试版。更换版本时先正常退出旧程序、备份重要录音，再把新包解压到独立目录；无需为了启动关闭系统防护。真实声卡、长时录音和升级/回退不以 CI 通过代替验收。macOS 暂无分发包。

操作细节见[快速上手 PDF](output/pdf/LeoMoon-Trace-Quick-Start-preview.37-zh-CN.pdf)和[使用说明](docs/28-USER-GUIDE.md)。

## 反馈与交流

欢迎通过 [GitHub Issues](https://github.com/Sceneryyyy/Trace/issues) 提交问题和使用建议。反馈时请说明软件版本、Windows 版本、采集设备与采样率、复现步骤以及预期和实际表现，可直接使用[反馈模板](docs/internal-test/FEEDBACK.md)。

“设置与帮助 → 帮助与诊断”提供诊断导出，也可以通过邮件 **472841772@qq.com** 反馈。分享前请检查内容，个人录音无需公开上传。

## 开发与文档

Trace 使用 Electron、React 与 TypeScript 构建桌面界面，原生 C++ / WASAPI 处理 Windows 音频采集与回放，libebur128 负责响度计量，FFmpeg 处理格式转换。

使用项目要求的 Node/npm 版本，在仓库根目录安装锁定依赖并执行基础检查与构建：

```bash
npm ci
npm run typecheck
npm test
npm run build
```

Windows 原生引擎和分发包还需准备 C++ 工具链及音频依赖，按 [Windows 开发环境说明](docs/09-WINDOWS-SETUP.md)操作。固定版本见[工具链清单](toolchain.trace.json)。

- [产品范围](docs/01-PRODUCT.md)与[架构说明](docs/02-ARCHITECTURE.md)：了解产品设计和模块边界。
- [文档索引](docs/README.md)：查找操作、开发和测试资料。
- [开发交接](docs/13-HANDOFF.md)与[任务单](docs/07-BACKLOG.md)：查阅开发进度和待办；[验收清单](docs/76-RELEASE-CHECKLIST.md)记录验证范围。

## 许可与来源

Trace 基于 [Boof2015/Prism](https://github.com/Boof2015/prism) 开发，复用起点为提交 `df0755b8caaaab85157ac51aefffca0526974fc1`。感谢 Prism 作者及相关开源项目。

项目遵循 [GNU GPL v3](LICENSE)，保留[第三方声明](THIRD_PARTY_NOTICES.md)、[上游原始 README](README-Prism.md)和[来源记录](docs/archive/iterations/14-SOURCES.md)。Trace 的功能与使用方式以本页及项目文档为准。
