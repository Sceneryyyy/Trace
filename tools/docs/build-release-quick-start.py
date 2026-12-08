"""Build the version-matched Trace quick-start (ReportLab + fontTools)."""
from pathlib import Path
from xml.sax.saxutils import escape
from hashlib import sha256
from fontTools.ttLib import TTFont as Font
from fontTools.varLib.instancer import instantiateVariableFont
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph
import argparse
import json

root = Path(__file__).resolve().parents[2]
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]

parser = argparse.ArgumentParser()
parser.add_argument("font", type=Path)
parser.add_argument("output", nargs="?", type=Path,
                    default=root / "output" / "pdf" / f"LeoMoon-Trace-Quick-Start-{version}-zh-CN.pdf")
args = parser.parse_args()
assert sha256(args.font.read_bytes()).hexdigest() == "a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da"
for name, weight in (("TraceCN", 400), ("TraceBold", 700)):
    target = args.font.with_name(name + ".ttf")
    with Font(args.font) as variable:
        instantiateVariableFont(variable, {"wght": weight}, inplace=True)
        variable.save(target)
    pdfmetrics.registerFont(TTFont(name, str(target)))

args.output.parent.mkdir(parents=True, exist_ok=True)
c = Canvas(str(args.output), pagesize=A4, pageCompression=1, invariant=1)
c.setTitle(f"Trace 声迹快速上手 · {version}")
c.setAuthor("LeoMoon / Trace")
w, h = A4
m = 50
paper = HexColor("#F5FAF8")
ink = HexColor("#172C2B")
muted = HexColor("#466362")
teal = HexColor("#066C64")
lime = HexColor("#B5F47C")
line = HexColor("#D3E7E1")

def para(value, y, size=12, color=ink, bold=False, width=w-2*m, x=m):
    s = ParagraphStyle("trace", fontName="TraceBold" if bold else "TraceCN",
                       fontSize=size, leading=size*1.57, textColor=color, wordWrap="CJK")
    q = Paragraph(escape(value), s)
    _, height = q.wrap(width, h)
    if y-height < 62:
        raise ValueError("Content exceeds page at " + value)
    q.drawOn(c, x, y-height)
    return y-height

def open_page(n, title, subtitle):
    c.bookmarkPage(f"guide-{n}")
    c.addOutlineEntry(title, f"guide-{n}", 0)
    c.setFillColor(paper); c.rect(0, 0, w, h, stroke=0, fill=1)
    c.setFillColor(ink); c.rect(0, h-164, w, 164, stroke=0, fill=1)
    para("LeoMoon / TRACE     ·     WINDOWS x64", h-42, 11, lime, True)
    para(title, h-80, 25, white, True)
    para(subtitle, h-124, 11, white)
    return h-201

def block(number, label, body, y):
    c.setFillColor(lime); c.roundRect(m, y-24, 29, 24, 6, stroke=0, fill=1)
    para(number, y-3, 10, ink, True, 25, m+7)
    y = para(label, y, 14, teal, True, w-2*m-43, m+43)-3
    y = para(body, y, width=w-2*m-43, x=m+43)
    return y-20

def foot(n):
    c.setStrokeColor(line); c.line(m, 48, w-m, 48)
    c.setFont("TraceCN", 9); c.setFillColor(muted)
    c.drawString(m, 29, f"Trace 声迹  /  快速上手  /  {version}")
    c.drawRightString(w-m, 29, f"0{n} / 02")
    c.showPage()

y = open_page(1, "录下系统声音", "Trace 声迹 · 音频分析录音机 / 快速上手")
for number, title, body in [
    ("01", "完整解压", "拿到 Windows x64 便携包后，完整解压程序 ZIP，再运行 Trace.exe。保留应用目录中的配套文件。"),
    ("02", "选对设备", "选择正在播放声音的系统输出设备。播放一段声音，确认电平和滚动波形有变化。未录音也可以监测。"),
    ("03", "检查录音设置", "打开「设置与帮助 → 录音与保存」，核对目录和格式。初次测试可用 WAV；实际采集率由设备和系统输出格式决定。"),
    ("04", "录制并回听", "点击录音开始，停止后等文件处理完成。在「音频文件」打开录音，沿时间轴定位，按 Space 播放或暂停。录音时可看历史，但须先停止录音才能回听。"),
    ("05", "补存刚才的声音", "实时缓存默认 60 秒，可在「设置与帮助 → 录音与保存」调整为 1–600 秒。点「保存缓存」可保留整段或选区内的音频与标记备注。"),
]:
    y = block(number, title, body, y)
para("更新前先停止录音并退出旧版，把新版解压到独立目录。版本号可在齿轮 →「关于」查看。", y-2, 10, muted)
foot(1)

y = open_page(2, "打标、循环与分享", "找到可疑的一帧，记下听到的内容，再把整段会话交给同事。")
for number, title, body in [
    ("01", "实时监听时按 M", "听到想保留的位置就按 M。打开缓存后，可在标记轨查看仍在缓存内的点，点击菱形定位。设置的「行为」分类可自定义快捷键和启用全局打点。"),
    ("02", "拖出选区，再按 Shift+M", "打开缓存或文件后拖出选区，按 Shift+M 保存循环区间。点标记轨上的循环按钮可试听。"),
    ("03", "为标记填写名称和备注", "点击轨道上的标记文字即可修改名称、时间和备注。实时监听时点最近一枚标记补备注，打开缓存后可在轨道上核对。"),
    ("04", "分享含整段音频的会话", "导出 .tracecapture：打开「报告 → 测量报告 → 录音会话」，选择「完整会话 · 含音频」。含音频版保留整段及标记，不随选区裁切。单个包及其展开内容均限 2 GiB。"),
    ("05", "打开别人发来的会话", "用「音频文件 → 打开 Trace 会话」。完整含音频会话可定位和循环试听，但不会改写收到的分享包。只想分享测量时，可改选「仅分析数据」。"),
]:
    y = block(number, title, body, y)
para("反馈：https://github.com/Sceneryyyy/Trace/issues", y-2, 10, muted)
foot(2)
c.save()
