"""Junta la app, el ayudante y sus herramientas en una sola pagina para el telefono, y escribe las ordenes que se examinan."""
import re, subprocess
from pathlib import Path
A = Path(__file__).parent; h = (A.parent / "index.html").read_text(encoding="utf-8")
h = re.sub(r'<link rel="manifest"[^>]*>', "", h)
h = re.sub(r"<script>[^<]*serviceWorker[\s\S]*?</script>", "", h)
h = re.sub(r'<link[^>]*icono\.png[^>]*>', "", h)
assert "serviceWorker" not in h, "queda el service worker"
assert h.count('["home","Inicio"]') == 1
h = h.replace('["home","Inicio"]', '["home","Charla"]')
cola = "".join("<script>\n" + (A / "web" / f).read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n</script>\n" for f in ("ayudante.js", "jose.js"))
h = h.replace("</body>", cola + "</body>", 1)
d = A / "app/src/main/assets/web"; d.mkdir(parents=True, exist_ok=True); (d / "index.html").write_text(h, encoding="utf-8")
o = subprocess.run(["node", "-e", "const a=require('./web/ayudante.js');process.stdout.write(a.ordenIA(require('./web/jose.js')))"], cwd=A, capture_output=True, text=True, check=True).stdout
(A.parent / "examen/orden.txt").write_text(o, encoding="utf-8"); print(len(h), len(o))
