package com.kurodrive.cockpit

import android.app.Notification
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject

/**
 * Intercepts live Android notifications from Waze, Google Maps, Spotify, and YouTube Music
 * and forwards structured updates directly into the KuroDrive WebView (`window.KuroDriveBridge`).
 *
 * Users enable this once in Android Settings -> Notification Access -> KuroDrive Nav & Media Sync.
 */
class KuroDriveNotificationService : NotificationListenerService() {

    companion object {
        const val ACTION_NAVIGATION_UPDATE = "com.kurodrive.cockpit.NAVIGATION_UPDATE"
        const val ACTION_MEDIA_UPDATE = "com.kurodrive.cockpit.MEDIA_UPDATE"
        const val ACTION_WAZE_ALERT = "com.kurodrive.cockpit.WAZE_ALERT"
        const val EXTRA_PAYLOAD = "payload_json"

        private const val PKG_WAZE = "com.waze"
        private const val PKG_GMAPS = "com.google.android.apps.maps"
        private const val PKG_SPOTIFY = "com.spotify.music"
        private const val PKG_YTM = "com.google.android.apps.youtube.music"
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val pkg = sbn?.packageName ?: return
        val extras = sbn.notification?.extras ?: return

        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim().orEmpty()
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim().orEmpty()
        val subText = extras.getCharSequence(Notification.EXTRA_SUB_TEXT)?.toString()?.trim().orEmpty()

        if (title.isEmpty() && text.isEmpty()) return

        when (pkg) {
            PKG_WAZE -> handleNavigation(provider = "waze", title = title, text = text, subText = subText)
            PKG_GMAPS -> handleNavigation(provider = "gmaps", title = title, text = text, subText = subText)
            PKG_SPOTIFY -> handleMedia(source = "spotify", title = title, text = text, subText = subText)
            PKG_YTM -> handleMedia(source = "youtube_music", title = title, text = text, subText = subText)
        }
    }

    private fun handleNavigation(provider: String, title: String, text: String, subText: String) {
        val combined = "$title $text $subText".lowercase()

        // Detect Waze road hazard / police / speed camera alerts
        if (provider == "waze") {
            val alertType = when {
                combined.contains("police") -> "police"
                combined.contains("camera") || combined.contains("speed trap") -> "camera"
                combined.contains("standstill") || combined.contains("heavy traffic") -> "traffic"
                combined.contains("hazard") || combined.contains("object") || combined.contains("pothole") -> "hazard"
                else -> null
            }
            if (alertType != null) {
                val alertJson = JSONObject().apply {
                    put("id", "waze-${System.currentTimeMillis()}")
                    put("alertType", alertType)
                    put("label", if (title.isNotEmpty()) title else text)
                    put("distanceMeters", extractDistanceMeters(combined) ?: 450)
                }
                sendBroadcast(Intent(ACTION_WAZE_ALERT).apply {
                    setPackage(packageName)
                    putExtra(EXTRA_PAYLOAD, alertJson.toString())
                })
                return
            }
        }

        val maneuver = when {
            combined.contains("keep right") || combined.contains("slight right") -> "slight-right"
            combined.contains("keep left") || combined.contains("slight left") -> "slight-left"
            combined.contains("turn right") || combined.contains("right onto") -> "right"
            combined.contains("turn left") || combined.contains("left onto") -> "left"
            combined.contains("arrive") || combined.contains("destination") -> "arrive"
            else -> "straight"
        }

        val prefix = when (maneuver) {
            "right" -> "turn right onto"
            "left" -> "turn left onto"
            "slight-right" -> "keep right toward"
            "slight-left" -> "keep left toward"
            "arrive" -> "arrive at"
            else -> "continue on"
        }

        val etaMinutes = extractEtaMinutes(combined) ?: 12
        val distanceMeters = extractDistanceMeters(combined) ?: 350
        val remainingKm = extractRemainingKm(combined) ?: (etaMinutes * 0.55)

        val navJson = JSONObject().apply {
            put("provider", provider)
            put("maneuver", maneuver)
            put("instructionPrefix", prefix)
            put("street", if (text.isNotEmpty()) text.take(80) else title.take(80))
            put("distanceMeters", distanceMeters)
            put("etaMinutes", etaMinutes)
            put("remainingKm", remainingKm)
            put("destinationName", if (subText.isNotEmpty()) subText.take(60) else title.take(60))
        }

        sendBroadcast(Intent(ACTION_NAVIGATION_UPDATE).apply {
            setPackage(packageName)
            putExtra(EXTRA_PAYLOAD, navJson.toString())
        })
    }

    private fun handleMedia(source: String, title: String, text: String, subText: String) {
        val parts = text.split(" · ", " - ")
        val artist = parts.firstOrNull()?.take(80)?.ifEmpty { "Playing on Phone" } ?: "Playing on Phone"
        val album = if (parts.size > 1) parts[1].take(80) else subText.ifEmpty { if (source == "spotify") "Spotify" else "YouTube Music" }

        val mediaJson = JSONObject().apply {
            put("source", source)
            put("title", title.ifEmpty { "Unknown Track" }.take(90))
            put("artist", artist)
            put("album", album.take(90))
            put("isPlaying", true)
            put("positionSec", 0)
            put("durationSec", 210)
        }

        sendBroadcast(Intent(ACTION_MEDIA_UPDATE).apply {
            setPackage(packageName)
            putExtra(EXTRA_PAYLOAD, mediaJson.toString())
        })
    }

    private fun extractDistanceMeters(text: String): Int? {
        Regex("""(\d+(?:\.\d+)?)\s*km""").find(text)?.let {
            return ((it.groupValues[1].toDoubleOrNull() ?: return null) * 1000).toInt()
        }
        Regex("""(\d+)\s*m\b""").find(text)?.let {
            return it.groupValues[1].toIntOrNull()
        }
        return null
    }

    private fun extractEtaMinutes(text: String): Int? {
        Regex("""(\d+)\s*min""").find(text)?.let {
            return it.groupValues[1].toIntOrNull()
        }
        return null
    }

    private fun extractRemainingKm(text: String): Double? {
        Regex("""(\d+(?:\.\d+)?)\s*km""").find(text)?.let {
            return it.groupValues[1].toDoubleOrNull()
        }
        return null
    }
}
