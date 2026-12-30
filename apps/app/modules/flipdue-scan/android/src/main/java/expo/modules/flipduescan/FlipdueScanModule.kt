package expo.modules.flipduescan

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Process
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.FileProvider
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

class FlipdueScanModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FlipdueScan")
    Events("onShare")

    // Which of the named apps are on this phone.
    Function("installedPackages") { names: List<String> ->
      val packages = appContext.reactContext?.packageManager
      names.filter { name -> runCatching { packages!!.getPackageInfo(name, 0) }.isSuccess }
    }

    Function("hasUsageAccess") {
      val context = appContext.reactContext!!
      val ops = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
      @Suppress("DEPRECATION")
      val mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
      mode == AppOpsManager.MODE_ALLOWED
    }

    Function("openUsageAccess") {
      val context = appContext.reactContext!!
      val own = Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:${context.packageName}"))
      own.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      // Some phones only offer the list of every app.
      runCatching { context.startActivity(own) }.onFailure {
        context.startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    }

    // When each of the named apps was installed and last opened.
    Function("usage") { names: List<String>, days: Int ->
      val context = appContext.reactContext!!
      val manager = context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
      val now = System.currentTimeMillis()
      val stats = manager.queryAndAggregateUsageStats(now - days * 86_400_000L, now)
      names.mapNotNull { name ->
        val info = runCatching { context.packageManager.getPackageInfo(name, 0) }.getOrNull() ?: return@mapNotNull null
        val used = stats[name]?.let { s ->
          // Playing in the background counts as use.
          val service = if (Build.VERSION.SDK_INT >= 29) s.lastTimeForegroundServiceUsed else 0L
          maxOf(s.lastTimeUsed, service)
        } ?: 0L
        // Android reports a date near 1970 for "never".
        mapOf(
          "name" to name,
          "installedAt" to info.firstInstallTime.toDouble(),
          "lastUsed" to if (used < 86_400_000L) 0.0 else used.toDouble()
        )
      }
    }

    // Payment alerts: whether Android lets us read notifications, and what has been queued.
    Function("hasNotificationAccess") {
      val context = appContext.reactContext!!
      NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
    }

    Function("openNotificationAccess") {
      val context = appContext.reactContext!!
      context.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    // Sideloaded apps must be allowed "restricted settings" here first (Android 13+).
    Function("openAppSettings") {
      val context = appContext.reactContext!!
      val own = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
      context.startActivity(own.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    Function("setAlertsEnabled") { enabled: Boolean -> Inbox.setEnabled(appContext.reactContext!!, enabled) }

    Function("takeAlerts") { Inbox.take(appContext.reactContext!!) }

    // The processor type this phone prefers, to pick the matching (smaller) APK.
    Function("abi") { Build.SUPPORTED_ABIS.firstOrNull() ?: "" }

    // Downloads a newer APK and hands it to Android's installer. Resolves "permission" when the
    // user first has to allow installs from Flipdue, otherwise "installing".
    AsyncFunction("installUpdate") { url: String, sha256: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("no_context", "The app is not ready", null)
        return@AsyncFunction
      }
      Thread {
        runCatching {
          val apk = File(context.cacheDir, "updates/Flipdue.apk")
          if (!apk.exists() || digest(apk) != sha256) download(url, apk)
          check(digest(apk) == sha256) { "The download was damaged" }
          if (Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
            val allow = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}"))
            context.startActivity(allow.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            "permission"
          } else {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.updates", apk)
            val install = Intent(Intent.ACTION_VIEW)
              .setDataAndType(uri, "application/vnd.android.package-archive")
              .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(install)
            "installing"
          }
        }.fold(
          { promise.resolve(it) },
          { promise.reject("update_failed", "Could not download the update", it) }
        )
      }.start()
    }

    // The picture shared into the app, handed over once.
    Function("takeSharedImage") {
      appContext.currentActivity?.intent?.let { take(it) }
    }

    OnNewIntent { intent ->
      take(intent)?.let { sendEvent("onShare", mapOf("uri" to it)) }
    }

    // Lines of text in reading order: top to bottom, then left to right.
    AsyncFunction("readText") { uri: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) {
        promise.reject("no_context", "The app is not ready", null)
        return@AsyncFunction
      }
      val image = runCatching { InputImage.fromFilePath(context, Uri.parse(uri)) }.getOrElse {
        promise.reject("bad_image", "Could not open the picture", it)
        return@AsyncFunction
      }
      TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        .process(image)
        .addOnSuccessListener { text ->
          val lines = text.textBlocks
            .flatMap { it.lines }
            .sortedWith(compareBy({ it.boundingBox?.top ?: 0 }, { it.boundingBox?.left ?: 0 }))
          promise.resolve(lines.map { it.text })
        }
        .addOnFailureListener { promise.reject("read_failed", "Could not read the picture", it) }
    }
  }

  private fun download(url: String, target: File) {
    target.parentFile?.mkdirs()
    val connection = URL(url).openConnection() as HttpURLConnection
    connection.connectTimeout = 20_000
    connection.readTimeout = 60_000
    try {
      check(connection.responseCode == 200) { "Download failed: ${connection.responseCode}" }
      connection.inputStream.use { input -> target.outputStream().use { input.copyTo(it) } }
    } finally {
      connection.disconnect()
    }
  }

  private fun digest(file: File): String {
    val hash = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
      val buffer = ByteArray(1 shl 16)
      while (true) {
        val read = input.read(buffer)
        if (read < 0) break
        hash.update(buffer, 0, read)
      }
    }
    return hash.digest().joinToString("") { "%02x".format(it) }
  }

  private fun take(intent: Intent): String? {
    if (intent.action != Intent.ACTION_SEND || intent.type?.startsWith("image/") != true) return null
    @Suppress("DEPRECATION")
    val uri = intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM) ?: return null
    intent.removeExtra(Intent.EXTRA_STREAM)
    return uri.toString()
  }
}
