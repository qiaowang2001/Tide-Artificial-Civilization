from pathlib import Path
import base64, sys

html = Path("index.html").read_text(encoding="utf8")
for f in ("model", "design", "world", "sample", "ui"):
    js = Path(f + ".js").read_text(encoding="utf8")
    html = html.replace(
        f'<script src="{f}.js"></script>', "<script>\n" + js + "\n</script>"
    )
html = html.replace(
    'src="bios.png"',
    'src="data:image/png;base64,'
    + base64.b64encode(Path("bios.png").read_bytes()).decode()
    + '"',
)
Path(sys.argv[1] if len(sys.argv) > 1 else "Tide_5_0.html").write_text(
    html, encoding="utf8"
)
