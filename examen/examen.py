"""Examina una IA de movil con frases como las que dira José. Todo en este ordenador, sin internet una vez descargada."""
import json, re, sys, time, unicodedata, urllib.request
from pathlib import Path
import litert_lm
A = Path(__file__).parent; clave = sys.argv[1]; C = json.loads((A / "cerebros.json").read_text())[clave]
if not C["archivo"]:
    fs = json.load(urllib.request.urlopen(f"https://huggingface.co/api/models/{C['repo']}?blobs=true"))["siblings"]
    print("archivos:", [(f["rfilename"], f.get("size")) for f in fs if f["rfilename"].endswith("litertlm")])
    C["archivo"] = min((f for f in fs if f["rfilename"].endswith(".litertlm")), key=lambda f: (any(x in f["rfilename"].lower() for x in ("mediatek", "tensor", "qualcomm", "sm8", "intel", "gpu", "web")), len(f["rfilename"])))["rfilename"]
f = Path("modelo.litertlm"); urllib.request.urlretrieve(f"https://huggingface.co/{C['repo']}/resolve/main/{C['archivo']}", f)
import hashlib
h = hashlib.sha256()
with f.open("rb") as o:
    while b := o.read(1 << 20): h.update(b)
print("FICHA", json.dumps(dict(url=f"https://huggingface.co/{C['repo']}/resolve/" + json.load(urllib.request.urlopen(f"https://huggingface.co/api/models/{C['repo']}"))["sha"] + "/" + C["archivo"], bytes=f.stat().st_size, sha256=h.hexdigest()))); print("API:", [x for x in dir(litert_lm) if not x.startswith("_")])
llano = lambda s: "".join(c for c in unicodedata.normalize("NFD", str(s).lower()) if not unicodedata.combining(c))
B = litert_lm.Backend
motor = litert_lm.Engine(str(f), backend=B.CPU() if isinstance(B.CPU, type) else B.CPU)
orden, filas, bien, t0 = (A / "orden.txt").read_text(), [], 0, time.time()
def pregunta(x):
    with motor.create_conversation(messages=[{"role": "system", "content": [{"type": "text", "text": orden}]}]) as c:
        r = c.send_message(x + (" /no_think" if "qwen3" in clave else ""))
    return "".join(p.get("text", "") for p in r["content"]) if isinstance(r, dict) else str(r)
for x, q in json.loads((A / "frases.json").read_text()) + json.loads((A / "frases2.json").read_text()):
    t = time.time()
    try: r = pregunta(x)
    except Exception as e: r = f"FALLO {type(e).__name__}: {e}"
    s = time.time() - t; m = re.search(r"\{.*\}", re.sub(r"(?s)<think>.*?</think>", "", r), re.S); d = {}
    try: d = json.loads(m[0])
    except Exception: pass
    n = lambda v: re.sub(r"(?<=\d)[.,](?=\d{3})", "", llano(v))
    malos = [k for k, v in q.items() if not any(n(o) in n(d.get(k, "") if isinstance(d, dict) else "") for o in v.split("|"))]
    # numeros que no ha dicho José: inventados
    inv = [k for k in ("importe", "cantidad") if isinstance(d, dict) and re.sub(r"\D", "", n(d.get(k, ""))) and re.sub(r"\D", "", n(d[k])) not in n(x) and k not in q]
    ok = not malos and not inv; bien += ok; filas.append((ok, "accion" in malos, s)); print("OK " if ok else "MAL", f"{s:5.1f}s", x, "=>", " ".join(r.split())[:260], "" if ok else f"  [{malos}{inv}]", flush=True)
n1 = len(json.loads((A / "frases.json").read_text()))
print(f"\nNUEVAS (nunca vistas): {sum(o for o, *_ in filas[n1:])}/{len(filas)-n1} perfectas, {sum(not a for _, a, _ in filas[n1:])}/{len(filas)-n1} entiende la accion")
print(f"RESULTADO {C['nombre']}: {bien}/{len(filas)} perfectas, {sum(not a for _, a, _ in filas)}/{len(filas)} entiende la accion, media {sum(s for *_, s in filas)/len(filas):.1f}s, {f.stat().st_size/1e6:.0f} MB")
