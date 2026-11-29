import re, sys
from PIL import Image, ImageDraw
def sheet(png, xml, out, cols=10, cell=150, scale=0.6):
    im = Image.open(png).convert("RGBA"); x = open(xml).read()
    items = re.findall(r'name="([^"]+)" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"', x)
    rows = (len(items) + cols - 1) // cols
    o = Image.new("RGBA", (cols * cell, rows * (cell + 16)), (60, 70, 90, 255)); d = ImageDraw.Draw(o)
    for i, (n, X, Y, w, h) in enumerate(items):
        X, Y, w, h = map(int, (X, Y, w, h))
        t = im.crop((X, Y, X + w, Y + h)); k = min(scale, (cell - 8) / max(w, h)); t = t.resize((max(1, int(w * k)), max(1, int(h * k))))
        cx, cy = (i % cols) * cell, (i // cols) * (cell + 16)
        o.paste(t, (cx + (cell - t.width) // 2, cy + 16 + (cell - t.height) // 2), t)
        d.text((cx + 3, cy + 2), re.sub(r"\D", "", n)[-3:] if re.search(r"\d", n) else n[:12], fill=(255, 255, 0, 255))
    o.save(out)
if __name__ == "__main__":
    sheet(*sys.argv[1:4])
