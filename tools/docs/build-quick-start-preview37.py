"""Build the version-matched Trace preview.37 quick-start (ReportLab + fontTools)."""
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

parser = argparse.ArgumentParser()
parser.add_argument("font", type=Path)
parser.add_argument("output", type=Path)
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
c.setTitle("Trace 声迹快速上手 · preview.37")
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
    c.drawString(m, 29, "Trace 声迹  /  快速上手  /  0.1.0-preview.37")
    c.drawRightString(w-m, 29, f"0{n} / 02")
    c.showPage()

y = open_page(1, "录下系统声音", "Trace 声迹 · 音频分析录音机 / 快速上手")
for number, title, body in [
    ("01", "完整解压", "在 GitHub Releases 下载 Windows x64 预发布包并核对 SHA256。完整解压程序 ZIP，运行 Trace.exe，保留应用目录内的全部配套文件。"),
    ("02", "选对设备", "选择正在播放声音的系统输出设备。播放一段声音，确认电平和滚动波形有变化。未录音也可以监测。"),
    ("03", "检查录音设置", "打开「设置与帮助 → 录音与保存」，核对目录和格式。初次测试可用 WAV；实际采集率由设备和系统输出格式决定。"),
    ("04", "录制并回听", "点击录音开始，停止后等文件处理完成。在「音频文件」打开录音，沿时间轴定位，按 Space 播放或暂停。录音时可看历史，但须先停止录音才能回听。"),
    ("05", "补存刚才的声音", "监测中的历史缓存在内存里，最长约 60 秒。需要保留时，点「保存缓存」，也可先建立选区再保存。"),
]:
    y = block(number, title, body, y)
para("这是未签名预发布测试版。更新前先停止录音并退出旧版，备份重要录音，把新版解压到独立目录。不要关闭系统防护。", y-2, 10, muted)
foot(1)

y = open_page(2, "打标、循环与分享", "找到可疑的一帧，记下听到的内容，再把整段会话交给同事。")
for number, title, body in [
    ("01", "在游标位置按 M", "打开已分析的录音或导入素材。把游标放到想记下的位置，按 M 或使用 Tag 栏的点标记按钮。点击整段概览中的点标记会定位，不会自动播放。"),
    ("02", "拖出选区，再按 Shift+M", "区间标记保存起止时间，不会自动开始播放。需要反复听时，点整段标记概览的循环按钮，或在标记列表中点「循环试听」。"),
    ("03", "为标记填写名称和备注", "从 Tag 栏打开标记管理。名称可以写「脚步突变」，备注记录场景、设备或复现条件。回到同一位置时，可对照备注再次试听。"),
    ("04", "分享含整段音频的会话", "导出 .tracecapture：打开「报告 → 测量报告 → 录音会话」，选择「完整会话 · 含音频」。含音频版保留整段及标记，不随选区裁切。单个包及其展开内容均限 2 GiB。"),
    ("05", "打开别人发来的会话", "用「音频文件 → 打开 Trace 会话」。完整含音频会话可定位和循环试听，但不会改写收到的分享包。只想分享测量时，可改选「仅分析数据」。"),
]:
    y = block(number, title, body, y)
para("反馈：https://github.com/Sceneryyyy/Trace/issues", y-2, 10, muted)
foot(2)
c.save()
