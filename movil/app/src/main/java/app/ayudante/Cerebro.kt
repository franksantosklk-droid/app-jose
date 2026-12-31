package app.ayudante

import android.app.ActivityManager
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.StatFs
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import com.google.ai.edge.litertlm.SamplerConfig
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/** La IA que vive en el telefono. Mira que movil es, elige la que aguanta, la baja una vez y contesta sin internet. */
class Cerebro(private val c: Context) {
    @Volatile var estado = "nada"        // nada, bajando, comprobando, lista, falla
    @Volatile var hecho = 0L
    @Volatile var dice = ""
    private var motor: Engine? = null
    private var hilo: Thread? = null

    private val ram: Long get() = ActivityManager.MemoryInfo().also { c.getSystemService(ActivityManager::class.java).getMemoryInfo(it) }.totalMem
    /** cerebros.json va de mejor a mas ligera. */
    val elegida: JSONObject? by lazy {
        val l = JSONArray(c.assets.open("cerebros.json").bufferedReader().readText())
        (0 until l.length()).map { l.getJSONObject(it) }.firstOrNull { it.getDouble("ram") * 1e9 <= ram }
    }
    private val archivo get() = File(c.filesDir, "cerebro-" + elegida!!.getString("id") + ".litertlm")        // sin ese final, la IA no lo reconoce
    private val parte get() = File(c.filesDir, archivo.name + ".parte")

    fun wifi(): Boolean {
        val g = c.getSystemService(ConnectivityManager::class.java)
        return g.getNetworkCapabilities(g.activeNetwork ?: return false)?.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED) == true
    }

    fun mira(): String {
        val e = elegida
        if (e != null && estado == "nada" && archivo.isFile) estado = "lista"
        return JSONObject().put("estado", if (e == null) "sin" else estado).put("nombre", e?.optString("nombre") ?: "").put("total", e?.optLong("bytes") ?: 0)
            .put("hecho", if (e != null && estado == "nada" && parte.isFile) parte.length() else hecho).put("dice", dice).put("wifi", wifi()).put("ram", ram).toString()
    }

    @Synchronized fun baja(conDatos: Boolean) {
        val e = elegida ?: return
        if (hilo?.isAlive == true || archivo.isFile) return
        if (!conDatos && !wifi()) { estado = "falla"; dice = "Conéctate a una wifi para bajar la IA."; return }
        val total = e.getLong("bytes")
        if (StatFs(c.filesDir.path).availableBytes < total - parte.length() + 500_000_000L) { estado = "falla"; dice = "Falta sitio en el teléfono. Libera unos ${(total / 1e9 + 1).toInt()} GB."; return }
        estado = "bajando"; dice = ""; hecho = parte.length()
        hilo = Thread {
            try {
                var intentos = 0
                while (parte.length() < total) {
                    try { trozo(e.getString("url"), total) } catch (x: java.io.IOException) { if (++intentos > 30) throw x; Thread.sleep(4000) }
                }
                estado = "comprobando"
                if (huella(parte) != e.getString("sha256")) { parte.delete(); throw IllegalStateException("huella") }
                parte.renameTo(archivo); estado = "lista"
            } catch (x: Exception) {
                estado = "falla"; dice = "Se ha cortado la descarga. Sigue por donde iba cuando me lo digas."
            }
        }.apply { start() }
    }

    private fun trozo(url: String, total: Long) {
        val con = URL(url).openConnection() as HttpURLConnection
        con.connectTimeout = 20000; con.readTimeout = 30000
        val desde = parte.length()
        if (desde > 0) con.setRequestProperty("Range", "bytes=$desde-")
        try {
            if (desde > 0 && con.responseCode != 206) { parte.delete(); return }
            if (con.responseCode !in 200..206) throw java.io.IOException("http ${con.responseCode}")
            java.io.FileOutputStream(parte, true).use { o ->
                val b = ByteArray(1 shl 16); val i = con.inputStream
                while (true) { val n = i.read(b); if (n < 0) break; o.write(b, 0, n); hecho = desde + o.channel.position() - desde; if (hecho > total) throw java.io.IOException("sobra") }
            }
        } finally { con.disconnect() }
    }

    private fun huella(f: File): String {
        val d = MessageDigest.getInstance("SHA-256"); val b = ByteArray(1 shl 20)
        f.inputStream().use { while (true) { val n = it.read(b); if (n < 0) break; d.update(b, 0, n) } }
        return d.digest().joinToString("") { "%02x".format(it) }
    }

    /** Una pregunta suelta, con las ordenes de la app. No recuerda la anterior: lo que haga falta va en las ordenes. */
    @Synchronized fun pregunta(orden: String, texto: String): String {
        val m = motor ?: arranca().also { motor = it }
        m.createConversation(ConversationConfig(systemInstruction = Contents.of(orden), samplerConfig = SamplerConfig(topK = 1, topP = 1.0, temperature = 0.0))).use {
            return it.sendMessage(texto).toString()
        }
    }

    private fun arranca(): Engine {
        val fallos = StringBuilder()
        for (b in listOf(Backend.GPU(), Backend.CPU())) {
            val m = Engine(EngineConfig(modelPath = archivo.path, backend = b, cacheDir = c.cacheDir.path))
            try { m.initialize(); return m } catch (x: Throwable) { fallos.append(b.javaClass.simpleName, ": ", x.message?.take(1500) ?: x.javaClass.simpleName, ". "); android.util.Log.w("Cerebro", "no arranca", x); runCatching { m.close() } }
        }
        throw IllegalStateException("La IA no arranca en este teléfono. $fallos")
    }

    @Synchronized fun suelta() { motor?.close(); motor = null }
}
