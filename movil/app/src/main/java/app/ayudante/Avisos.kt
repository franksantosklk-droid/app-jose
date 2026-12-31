package app.ayudante

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Recordatorios de verdad: los guarda y los lanza el propio telefono, sin internet y con la app cerrada. */
class Avisos : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        if (i.action == Intent.ACTION_BOOT_COMPLETED) return todos(c).keys().forEach { poner(c, it) }     // al reiniciar, Android los olvida
        val id = i.getStringExtra("id") ?: return
        val a = todos(c).optJSONObject(id) ?: return
        val g = c.getSystemService(NotificationManager::class.java)
        g.createNotificationChannel(NotificationChannel("avisos", "Recordatorios", NotificationManager.IMPORTANCE_HIGH))
        val abre = PendingIntent.getActivity(c, id.hashCode(), Intent(c, Principal::class.java), PendingIntent.FLAG_IMMUTABLE)
        g.notify(id.hashCode(), Notification.Builder(c, "avisos").setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(a.getString("titulo")).setContentText(a.getString("texto")).setStyle(Notification.BigTextStyle().bigText(a.getString("texto")))
            .setContentIntent(abre).setAutoCancel(true).build())
        guarda(c, todos(c).apply { remove(id) })
    }

    companion object {
        private fun caja(c: Context) = c.getSharedPreferences("avisos", Context.MODE_PRIVATE)
        fun todos(c: Context) = JSONObject(caja(c).getString("lista", "{}")!!)
        private fun guarda(c: Context, l: JSONObject) { caja(c).edit().putString("lista", l.toString()).commit() }
        private fun toque(c: Context, id: String) = PendingIntent.getBroadcast(c, id.hashCode(), Intent(c, Avisos::class.java).setAction("aviso").putExtra("id", id), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

        fun apuntar(c: Context, id: String, cuando: Long, titulo: String, texto: String) {
            guarda(c, todos(c).put(id, JSONObject().put("cuando", cuando).put("titulo", titulo).put("texto", texto)))
            poner(c, id)
        }

        fun poner(c: Context, id: String) {
            val a = todos(c).optJSONObject(id) ?: return
            c.getSystemService(AlarmManager::class.java).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, maxOf(a.getLong("cuando"), System.currentTimeMillis() + 2000), toque(c, id))
        }

        fun quitar(c: Context, id: String) {
            c.getSystemService(AlarmManager::class.java).cancel(toque(c, id))
            guarda(c, todos(c).apply { remove(id) })
        }
    }
}
