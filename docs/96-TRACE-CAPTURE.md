# 96 · 共享 Trace 会话

适用于 preview.36 及以上版本。一个 `.tracecapture` 文件可交给另一台 PC 的 Trace 或分析 Agent。时间单位以清单里的文件帧和采样率为准。分享前可在导出界面选择是否包含录音内容。

## 导出和打开

1. 停止录音，选择要分享的文件或成品，等待分析完成。若只想分享某一时段，先在时间轴建立选区。
2. 打开 **报告 → 测量报告 → 录音会话**。选择 **完整会话 · 含音频**，或选择 **仅分析数据** 并指定整段或当前选区，然后点 **导出会话**。保存到新文件名。含音频模式打包整个当前文件版本，同时保留当前游标、选区与时间窗。
3. 另一台 PC 在 Trace 的 **音频文件 → 打开 Trace 会话** 选择文件，也可把文件拖进 Trace。可移植程序支持用绝对文件路径作为启动参数。便携包不注册 Windows 文件关联。
4. 含音频会话在工作台打开，可回听、改 FFT 参数和重新分析。复核标记可定位。仅分析会话在只读面板打开，可按秒定位、切换左右声道，以指针或方向键查频点，也可定位到已保存的标记或测量事件。

含音频模式保存当前版本用于分析和回放的 PCM 分段。分析 MP3/AAC 成品时，包中是该成品的解码 PCM 和有效播放范围，清单仍记录原格式。仅分析模式保存导出时选定 FFT 大小下的数值，打开后可查的时间与分辨率由清单决定。短于完整 FFT 窗口时，仍保留波形和测量数据，并说明没有完整时频窗口。

## 单个会话的容量上限（preview.37 起）

单个 `.tracecapture` 最多 **2 GiB（2,147,483,648 字节）**。包文件本身和解包内容的总字节数都必须在上限以内，解包总量包含清单。超过上限时导出中止，不留下可见的未完成会话文件。打开超过上限的旧会话也会提示。接近上限时，ZIP 结构本身也占空间。导出大录音时可改用仅分析数据并缩小选区。该上限适用于每个共享会话，导出或打开时的临时副本、本机音频缓存和原录音累积空间单独计算。

## Agent 可读格式

`.tracecapture` 是标准 ZIP 或 ZIP64。先读 `manifest.json`，检查 `product` 为 `TraceCapture`，此处定义的格式 `version` 为 `1`。每个成员的字节数和 SHA256 在 `files` 中。帧号字符串是十进制文件帧。音频区间 `scope` 使用起点包含、终点排除，秒值为帧号除以 `source.sampleRate`。选区报告的 I 从选区起点累计。

| 文件 | 数据 |
| --- | --- |
| `manifest.json` | 模式、来源和 PCM 哈希、格式、原文件总帧数、范围、完整性、游标/时间窗/选区、复核标记，以及附件校验值 |
| `summary.csv` | 响度汇总、目标检查、测量配置、来源指纹、完整性、分布和标记 |
| `history.csv` | 逐点响度、电平、True Peak、状态、声道和绝对文件帧 |
| `events.csv` | 目标越界、数据缺口和错误的起止帧、极值与状态 |
| `waveform.csv` | 约 10 ms 的 PCM 最小值和最大值，按声道记录帧范围和状态位 |
| `preview.json` | 给 Trace 只读查看器使用的概览波形、抽样的响度历史、摘要和最多 1,000 条事件 |
| `audio/part-0000.wav` 等 | 仅含音频模式，按序号拼接。若 `audio.range` 存在，按该物理帧范围读取；范围映射后的第 0 帧对应会话第 0 帧 |
| `spectrogram/channel-0.bin` 和可选的 `channel-1.bin` | 仅分析模式，保存导出范围内的规则 FFT 网格，按声道分开 |

二进制声谱按时间行顺序存放。每行先写 1 字节状态，再写 `spectrum.bins` 个 little-endian float32 dBFS。从低频到高频。第 `i` 行的时间戳为 FFT 窗口**结束帧** `firstFrame + i × hop`，窗口起点为结束帧减 `fftSize`，第 `j` 个频点为 `j × sampleRate / fftSize` Hz。窗函数为周期 Hann。网格以原文件开头为基准，选区首个观察窗可能包含选区前的音频上下文。状态值 `0`、`1`、`2`、`3` 依次是未覆盖、就绪、缺口、错误。就绪行的 `-Infinity` 表示零幅度。未就绪行不参与数值统计。

下面示例通过 Python 标准库读取左声道最接近 17.5 秒的 FFT 观测，并获得最大幅度频点。大文件可顺序遍历需要的行。

```python
import json
import math
import struct
import zipfile

with zipfile.ZipFile("example.tracecapture") as capture:
    manifest = json.loads(capture.read("manifest.json"))
    spectrum = manifest["spectrum"]
    rate = manifest["source"]["sampleRate"]
    offset = 17.5 * rate - int(spectrum["firstFrame"])
    row = round(offset / spectrum["hop"])
    if not 0 <= row < spectrum["columns"]:
        raise ValueError("Time is outside this spectrum")
    stride = 1 + 4 * spectrum["bins"]
    with capture.open("spectrogram/channel-0.bin") as stream:
        stream.seek(row * stride)
        record = stream.read(stride)
    if record[0] != 1:
        raise ValueError(f"Spectrum row is unavailable ({record[0]})")
    dbfs = struct.unpack_from(f"<{spectrum['bins']}f", record, 1)
    bin_index = max(range(len(dbfs)), key=dbfs.__getitem__)
    if math.isfinite(dbfs[bin_index]):
        print(bin_index * rate / spectrum["fftSize"], dbfs[bin_index])
```

打开时校验清单、附件名、长度和 SHA256，验证后的副本解包到 Trace 的临时工作目录。正常退出时清理。导出在目标目录写临时文件，成功后发布为新文件。含音频的会话可能需要较多磁盘空间，Windows 便携候选的导出目标已验证为 NTFS。
