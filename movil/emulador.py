"""En un Android simulado: instala, deja que la app se baje su IA y le habla como José. Todo real."""
import json, subprocess, sys, time, urllib.request
import websocket


class Pagina:
    """Habla con la pagina que hay dentro de la app."""
    def __init__(self):
        for _ in range(20):
            try:
                u = next(x for x in json.load(urllib.request.urlopen("http://127.0.0.1:9333/json", timeout=5)) if x["type"] == "page")["webSocketDebuggerUrl"]
                self.w, self.n = websocket.create_connection(u, timeout=200, suppress_origin=True), 0
                return
            except Exception as e: x = e; time.sleep(3)
        raise x
    def evaluate(self, js, a=None):
        self.n += 1; js = f"({js})({json.dumps(a)})" if a is not None else js
        self.w.send(json.dumps(dict(id=self.n, method="Runtime.evaluate", params=dict(expression=js, returnByValue=True, awaitPromise=True))))
        while (r := json.loads(self.w.recv())).get("id") != self.n: pass
        r = r["result"]
        if "exceptionDetails" in r: raise RuntimeError(json.dumps(r["exceptionDetails"])[:400])
        return r["result"].get("value")
ID = json.load(open("movil/ficha.json"))["id"]; adb = lambda *a: subprocess.run(["adb", *a], capture_output=True, text=True).stdout.strip()
T0 = time.time(); di = lambda *a: print(f"[{time.time()-T0:5.0f}s]", *a, flush=True); mal = 0
def ok(c, n):
    global mal; mal += not c; di("ok " if c else "MAL", n)
def foto(n): open(f"/tmp/s/{n}.png", "wb").write(subprocess.run(["adb", "exec-out", "screencap", "-p"], capture_output=True).stdout)
def abre():
    adb("shell", "am", "start", "-W", "-n", f"{ID}/app.ayudante.Principal"); time.sleep(8); pid = adb("shell", "pidof", ID); adb("forward", "tcp:9333", f"localabstract:webview_devtools_remote_{pid}"); di("pid", pid); return pid
di(adb("shell", "cat /proc/meminfo | head -1"), adb("shell", "dumpsys package com.google.android.webview | grep versionName"))
for i in range(30):
    if "1 received" in adb("shell", "nc -z -w3 huggingface.co 443 && echo 1 received"): break
    if i % 10 == 9: adb("shell", "svc wifi disable; sleep 3; svc wifi enable")
    time.sleep(3)
di("red tras", i, "intentos:", adb("shell", "nc -z -w3 huggingface.co 443 && echo bien"))
adb("shell", "pm", "grant", ID, "android.permission.POST_NOTIFICATIONS"); abre(); foto("1")
if True:
    pag = Pagina
    REG = lambda n=6000: "\n".join(l[:230] for l in adb("logcat", "-d").splitlines() if any(k in l.lower() for k in ("litert", "cerebro", "ayudante", "tflite", "chromium", "webview", "anr", "fatal")))[-n:]
    try: m = pag(); m.w.settimeout(40); m.evaluate("1+1"); m.w.settimeout(200)
    except Exception as x:
        ok(False, f"no contesta al abrir: {x}"); print(REG(9000)); adb("shell", "am", "force-stop", ID); abre(); foto("1b"); m = pag()
    ok("ayudante" in m.evaluate("document.body.innerText"), "la app abre"); ia = lambda: json.loads(m.evaluate("Movil.ia()")); di("IA:", ia())
    m.evaluate("Movil.bajar(true)"); time.sleep(20); foto("2")
    while time.time() - T0 < 1500 and ia()["estado"] in ("bajando", "comprobando"): di(ia()["estado"], ia()["hecho"] // 10**6, "MB"); time.sleep(30); ia()["estado"] == "falla" and m.evaluate("Movil.bajar(true)"); time.sleep(1)
    ok(ia()["estado"] == "lista", "la IA se ha bajado sola y es la buena: " + str(ia()))
    def habla(t):
        a = time.time(); m.evaluate("t=>{oye(t)}", t); time.sleep(1)
        while m.evaluate("!!AY.piensa") and time.time() - a < 150: time.sleep(1)
        time.sleep(.5); r = m.evaluate("[...document.querySelectorAll('.ay-m')].at(-1).innerText").replace("\n", " "); di(f"JOSÉ: {t}  ->  ALFA ({time.time()-a:.0f}s): {r}"); return r
    def crudo(t):
        try: r = m.evaluate("t=>pideIA(ordenIA(AY.app),t).catch(e=>'FALLO '+e.message)", t)
        except Exception as e: r = "FALLO " + str(e)[:200]
        di("IA del teléfono:", t, "=>", r); return r
    ok('"accion"' in crudo("ayer le di cuatro mil a Wilkin"), "la IA contesta dentro del teléfono")
    ok("Rosa" in habla("me salió un trabajo donde doña Rosa, un baño completo"), "obra"); habla("sí")
    ok("4,000" in (z := habla("ayer le di cuatro mil a Wilkin")) and "ayer" in z, "pago"); foto("3"); ok("Apuntado" in habla("sí"), "guardado")
    ok("3,400" in habla("se me fueron 3,400 en pintura para la casa de doña Rosa"), "gasto"); habla("sí"); ok("Wilkin" in habla("debo algo a Wilkin todavia?"), "consulta"); ok("Yo solo" in habla("qué carro me compro"), "se queda en su app")
    ok("minuto" not in habla("avísame en 1 minuto de llamar al plomero"), "aviso"); habla("sí"); foto("4"); di("avisos:", m.evaluate("Movil.recordatorios()"))
    adb("shell", "input", "keyevent", "HOME"); time.sleep(130); n = adb("shell", "dumpsys notification --noredact | grep -E 'android.(title|text)=' "); ok("plomero" in n, "el aviso salta con la app cerrada: " + n.replace("\n", " ")[:300]); adb("shell", "cmd", "statusbar", "expand-notifications"); time.sleep(2); foto("5"); adb("shell", "cmd", "statusbar", "collapse")
    adb("shell", "am", "force-stop", ID); abre(); m = pag(); ok("Wilkin" in m.evaluate("localStorage.getItem(KEY)"), "al cerrar y abrir no se pierde nada"); ok(ia()["estado"] == "lista", "la IA sigue ahí")
di("registro:", REG()); di("caidas:", adb("logcat", "-d", "-b", "crash")[-1500:]); print("EMULADOR:", "OK" if not mal else f"{mal} MAL"); sys.exit(bool(mal))
