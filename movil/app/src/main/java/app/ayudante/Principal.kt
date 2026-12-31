package app.ayudante

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.print.PrintAttributes
import android.print.PrintManager
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.view.WindowInsets
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.Executors

/** Una ventana con la app dentro. Todo lo que la app le puede pedir al telefono esta en Puente, y nada mas. */
@SuppressLint("SetJavaScriptEnabled")
class Principal : Activity() {
    private lateinit var web: WebView
    private lateinit var cerebro: Cerebro
    private val turno = Executors.newSingleThreadExecutor()
    private var voz: TextToSpeech? = null
    private var guardar = ""
    private var elegir: ValueCallback<Array<Uri>>? = null

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        cerebro = Cerebro(applicationContext)
        val archivos = WebViewAssetLoader.Builder().addPathHandler("/web/", object : WebViewAssetLoader.PathHandler {
            val de = WebViewAssetLoader.AssetsPathHandler(this@Principal)
            override fun handle(p: String) = de.handle("web/$p")
        }).build()
        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.fondo))
        web.settings.apply { javaScriptEnabled = true; domStorageEnabled = true; allowFileAccess = false; allowContentAccess = false; mediaPlaybackRequiresUserGesture = false }
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) = archivos.shouldInterceptRequest(r.url)
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean {
                if (r.url.host == WebViewAssetLoader.DEFAULT_DOMAIN) return false
                try { startActivity(Intent(Intent.ACTION_VIEW, r.url)) } catch (x: ActivityNotFoundException) { }      // WhatsApp, telefono, web: fuera de la app
                return true
            }
        }
        web.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(v: WebView, cb: ValueCallback<Array<Uri>>, p: FileChooserParams): Boolean {
                elegir?.onReceiveValue(null); elegir = cb
                return try { startActivityForResult(Intent(Intent.ACTION_GET_CONTENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE), 3); true } catch (x: ActivityNotFoundException) { elegir = null; false }
            }
        }
        web.addJavascriptInterface(Puente(), "Movil")
        web.setOnApplyWindowInsetsListener { v, i ->
            if (Build.VERSION.SDK_INT >= 30) i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime() or WindowInsets.Type.displayCutout()).let { v.setPadding(0, 0, 0, 0); (v.layoutParams as android.view.ViewGroup.MarginLayoutParams).apply { setMargins(it.left, it.top, it.right, it.bottom) }; v.requestLayout() }
            i
        }
        setContentView(web)
        if (b == null) web.loadUrl("https://${WebViewAssetLoader.DEFAULT_DOMAIN}/web/index.html") else web.restoreState(b)
        voz = TextToSpeech(applicationContext) { if (it == TextToSpeech.SUCCESS) voz?.language = Locale("es", "US") }
    }

    override fun onSaveInstanceState(o: Bundle) { super.onSaveInstanceState(o); web.saveState(o) }
    override fun onStop() { super.onStop(); voz?.stop() }
    override fun onDestroy() { voz?.shutdown(); turno.execute { cerebro.suelta() }; turno.shutdown(); super.onDestroy() }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() = web.evaluateJavascript("window.alVolver?.()===true") { if (it != "true") moveTaskToBack(true) }

    private fun avisa(que: String, d: JSONObject) = runOnUiThread { web.evaluateJavascript("window.alMovil?.(${JSONObject.quote(que)},$d)", null) }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(q: Int, r: Int, d: Intent?) {
        val bien = r == RESULT_OK
        when (q) {
            1 -> avisa("oido", JSONObject().put("texto", if (bien) d?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull() ?: "" else ""))
            2 -> { val u = d?.data; val ok = bien && u != null && runCatching { contentResolver.openOutputStream(u)!!.use { it.write(guardar.toByteArray()) } }.isSuccess; guardar = ""; avisa("guardado", JSONObject().put("bien", ok)) }
            3 -> { elegir?.onReceiveValue(if (bien && d?.data != null) arrayOf(d.data!!) else null); elegir = null }
        }
    }

    inner class Puente {
        private val c: Context get() = applicationContext
        @JavascriptInterface fun ia(): String = cerebro.mira()
        @JavascriptInterface fun bajar(conDatos: Boolean) = cerebro.baja(conDatos)
        @JavascriptInterface fun preguntar(id: Int, orden: String, texto: String) = turno.execute {
            val d = JSONObject().put("id", id)
            try { d.put("texto", cerebro.pregunta(orden.take(12000), texto.take(3000))) } catch (x: Throwable) { android.util.Log.w("Cerebro", "falla", x); d.put("error", x.message ?: x.javaClass.simpleName) }
            avisa("respuesta", d)
        }
        @JavascriptInterface fun permisoAvisos() = runOnUiThread { if (Build.VERSION.SDK_INT >= 33) requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 9) }
        @JavascriptInterface fun hayAvisos() = c.getSystemService(android.app.NotificationManager::class.java).areNotificationsEnabled()
        @JavascriptInterface fun recordar(id: String, cuando: Double, titulo: String, texto: String) = Avisos.apuntar(c, id, cuando.toLong(), titulo.take(80), texto.take(400))
        @JavascriptInterface fun olvidar(id: String) = Avisos.quitar(c, id)
        @JavascriptInterface fun recordatorios(): String = Avisos.todos(c).toString()
        @JavascriptInterface fun escuchar() = runOnUiThread {
            try { startActivityForResult(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-DO").putExtra(RecognizerIntent.EXTRA_PROMPT, "Dime"), 1) }
            catch (x: ActivityNotFoundException) { avisa("oido", JSONObject().put("texto", "").put("error", "Este teléfono no tiene dictado. Usa el micrófono del teclado.")) }
        }
        @JavascriptInterface fun hablar(t: String) { voz?.speak(t.take(600), TextToSpeech.QUEUE_FLUSH, null, "a") }
        @JavascriptInterface fun callar() { voz?.stop() }
        @JavascriptInterface fun compartir(t: String) = runOnUiThread { startActivity(Intent.createChooser(Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, t), null)) }
        @JavascriptInterface fun imprimir(titulo: String) = runOnUiThread { getSystemService(PrintManager::class.java).print(titulo.take(60).ifBlank { "Presupuesto" }, web.createPrintDocumentAdapter(titulo.take(60).ifBlank { "Presupuesto" }), PrintAttributes.Builder().build()) }
        @JavascriptInterface fun guardar(nombre: String, texto: String) = runOnUiThread {
            guardar = texto
            try { startActivityForResult(Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, nombre), 2) } catch (x: ActivityNotFoundException) { avisa("guardado", JSONObject().put("bien", false)) }
        }
    }
}
