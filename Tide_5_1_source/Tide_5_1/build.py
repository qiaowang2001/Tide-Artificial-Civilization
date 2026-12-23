"""Bundle the local client, images and resumable scenarios into one offline file."""
from pathlib import Path
import base64
import sys

html = Path("index.html").read_text(encoding="utf8")
for name in ("model", "design", "society", "world", "sample", "cityview", "ui"):
    js = Path(name + ".js").read_text(encoding="utf8")
    html = html.replace(f'<script src="{name}.js"></script>', "<script>\n" + js + "\n</script>")
for name in ("bios", "cities"):
    png = base64.b64encode(Path(name + ".png").read_bytes()).decode()
    html = html.replace(f'src="{name}.png"', f'src="data:image/png;base64,{png}"')
assert '<script src=' not in html and html.count("data:image/png;base64,") == 2
Path(sys.argv[1] if len(sys.argv) > 1 else "Tide_5_1.html").write_text(html, encoding="utf8")
