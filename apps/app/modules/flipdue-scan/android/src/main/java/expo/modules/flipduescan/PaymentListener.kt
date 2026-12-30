package expo.modules.flipduescan

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import java.io.File
import org.json.JSONArray
import org.json.JSONObject

/** Queues notifications about money from messaging, UPI and bank apps. Nothing else is kept. */
class PaymentListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (sbn.packageName !in SOURCES || !Inbox.isEnabled(this)) return
    val extras = sbn.notification.extras
    val text = listOfNotNull(
      extras.getCharSequence(Notification.EXTRA_TITLE),
      extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT),
    ).joinToString(" ")
    if (!MONEY.containsMatchIn(text) || OTP.containsMatchIn(text)) return
    Inbox.add(this, text, sbn.postTime)
  }

  companion object {
    private val MONEY = Regex("(₹|\\brs\\.?|\\binr\\b)\\s*[\\d,]+", RegexOption.IGNORE_CASE)
    private val OTP = Regex("\\botp\\b|one[- ]time password|verification code", RegexOption.IGNORE_CASE)
    val SOURCES = setOf(
      "com.google.android.apps.messaging", "com.samsung.android.messaging", "com.android.mms",
      "com.google.android.apps.nbu.paisa.user", "com.phonepe.app", "net.one97.paytm", "in.org.npci.upiapp",
    )
  }
}

/** Alerts waiting for the app to open. Kept where Android's cloud backup doesn't reach. */
object Inbox {
  private const val LIMIT = 200
  private fun queue(context: Context) = File(context.noBackupFilesDir, "flipdue_alerts.json")
  private fun switch(context: Context) = File(context.noBackupFilesDir, "flipdue_alerts_on")

  fun isEnabled(context: Context) = switch(context).exists()

  @Synchronized
  fun setEnabled(context: Context, enabled: Boolean) {
    if (enabled) {
      switch(context).createNewFile()
    } else {
      switch(context).delete()
      queue(context).delete()
    }
  }

  private fun read(context: Context): JSONArray =
    runCatching { JSONArray(queue(context).readText()) }.getOrDefault(JSONArray())

  @Synchronized
  fun add(context: Context, text: String, at: Long) {
    val old = read(context)
    val next = JSONArray()
    for (i in maxOf(0, old.length() - LIMIT + 1) until old.length()) next.put(old.get(i))
    next.put(JSONObject().put("text", text).put("at", at))
    queue(context).writeText(next.toString())
  }

  /** Hands the queue over once and deletes it. */
  @Synchronized
  fun take(context: Context): String {
    val all = read(context).toString()
    queue(context).delete()
    return all
  }
}
