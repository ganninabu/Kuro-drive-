package com.kurodrive.cockpit

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.provider.Settings
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

class MainActivity : AppCompatActivity(), LocationListener {

    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    private var locationManager: LocationManager? = null
    private lateinit var audioManager: AudioManager

    private val bridgeReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val payload = intent?.getStringExtra(KuroDriveNotificationService.EXTRA_PAYLOAD) ?: return
            when (intent.action) {
                KuroDriveNotificationService.ACTION_NAVIGATION_UPDATE ->
                    evalBridge("pushNavigation", payload)
                KuroDriveNotificationService.ACTION_MEDIA_UPDATE ->
                    evalBridge("pushMedia", payload)
                KuroDriveNotificationService.ACTION_WAZE_ALERT ->
                    evalBridge("pushWazeAlert", payload)
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Keep headunit display awake & immersive in landscape
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager

        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = false
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                cacheMode = WebSettings.LOAD_DEFAULT
                useWideViewPort = true
                loadWithOverviewMode = true
            }

            addJavascriptInterface(KuroDriveNativeInterface(), "KuroDriveNative")

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    return assetLoader.shouldInterceptRequest(request.url)
                }

                override fun shouldOverrideUrlLoading(
                    view: WebView,
                    request: WebResourceRequest
                ): Boolean {
                    val scheme = request.url.scheme ?: return false
                    if (scheme == "http" || scheme == "https") {
                        return if (request.url.host == "appassets.androidplatform.net") {
                            false
                        } else {
                            // Keep external links inside OS apps (Waze/Maps/Browser)
                            startActivity(Intent(Intent.ACTION_VIEW, request.url))
                            true
                        }
                    }
                    return true
                }
            }

            webChromeClient = WebChromeClient()
        }

        setContentView(webView)
        enterImmersiveMode()

        // Load bundled Vite SPA served locally from app/src/main/assets/www/
        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")

        requestRequiredPermissions()
        registerBridgeReceivers()
    }

    private fun enterImmersiveMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.insetsController?.let { controller ->
                controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                controller.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or View.SYSTEM_UI_FLAG_FULLSCREEN
                    or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                    or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                )
        }
    }

    private fun registerBridgeReceivers() {
        val filter = IntentFilter().apply {
            addAction(KuroDriveNotificationService.ACTION_NAVIGATION_UPDATE)
            addAction(KuroDriveNotificationService.ACTION_MEDIA_UPDATE)
            addAction(KuroDriveNotificationService.ACTION_WAZE_ALERT)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(bridgeReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(bridgeReceiver, filter)
        }
    }

    private fun requestRequiredPermissions() {
        val perms = mutableListOf(
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            perms.add(Manifest.permission.BLUETOOTH_CONNECT)
            perms.add(Manifest.permission.BLUETOOTH_SCAN)
        }

        val missing = perms.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, missing.toTypedArray(), 101)
        } else {
            startGpsUpdates()
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == 101 && grantResults.any { it == PackageManager.PERMISSION_GRANTED }) {
            startGpsUpdates()
        }
    }

    @SuppressLint("MissingPermission")
    private fun startGpsUpdates() {
        if (ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.ACCESS_FINE_LOCATION
            ) != PackageManager.PERMISSION_GRANTED
        ) return

        locationManager = getSystemService(Context.LOCATION_SERVICE) as LocationManager
        try {
            locationManager?.requestLocationUpdates(
                LocationManager.GPS_PROVIDER,
                500L,
                1f,
                this
            )
        } catch (_: Exception) {
            // Device may lack dedicated GPS provider
        }
    }

    override fun onLocationChanged(location: Location) {
        val speedKmh = if (location.hasSpeed()) location.speed * 3.6 else 0.0
        val heading = if (location.hasBearing()) location.bearing.toDouble() else 0.0
        val json = JSONObject().apply {
            put("speedKmh", speedKmh)
            put("headingDeg", heading)
            put("lat", location.latitude)
            put("lng", location.longitude)
            put("accuracyM", location.accuracy.toDouble())
        }
        evalBridge("pushGps", json.toString())
    }

    @Deprecated("Required for older Android headunit API levels")
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}

    private fun evalBridge(method: String, jsonPayload: String) {
        // Safely pass JSON literal directly without breaking string quoting
        val script = "window.KuroDriveBridge && window.KuroDriveBridge.$method($jsonPayload);"
        runOnUiThread {
            webView.evaluateJavascript(script, null)
        }
    }

    private fun dispatchMediaKey(keyCode: Int) {
        val eventTime = SystemClock.uptimeMillis()
        audioManager.dispatchMediaKeyEvent(KeyEvent(eventTime, eventTime, KeyEvent.ACTION_DOWN, keyCode, 0))
        audioManager.dispatchMediaKeyEvent(KeyEvent(eventTime, eventTime, KeyEvent.ACTION_UP, keyCode, 0))
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersiveMode()
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(bridgeReceiver)
        } catch (_: Exception) {}
        try {
            locationManager?.removeUpdates(this)
        } catch (_: Exception) {}
        webView.destroy()
        super.onDestroy()
    }

    /**
     * Native Android functions callable from the KuroDrive React dashboard via `window.KuroDriveNative`.
     */
    inner class KuroDriveNativeInterface {
        @JavascriptInterface
        fun isNativeAndroid(): Boolean = true

        @JavascriptInterface
        fun openZLink() {
            runOnUiThread {
                val launch = packageManager.getLaunchIntentForPackage("com.zjinnova.zlink")
                    ?: packageManager.getLaunchIntentForPackage("com.zjinnova.zlink5")
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(launch)
                } else {
                    Toast.makeText(this@MainActivity, "ZLink app not installed on this headunit", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun launchPackage(pkgName: String) {
            val allowed = setOf(
                "com.waze",
                "com.google.android.apps.maps",
                "com.spotify.music",
                "com.google.android.apps.youtube.music",
                "com.zjinnova.zlink",
                "com.zjinnova.zlink5"
            )
            if (pkgName !in allowed) return
            runOnUiThread {
                val launch = packageManager.getLaunchIntentForPackage(pkgName)
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(launch)
                } else {
                    Toast.makeText(this@MainActivity, "App not installed on headunit", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun sendMediaAction(action: String) {
            runOnUiThread {
                when (action) {
                    "play" -> dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PLAY)
                    "pause" -> dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PAUSE)
                    "toggle" -> dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
                    "next" -> dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_NEXT)
                    "prev" -> dispatchMediaKey(KeyEvent.KEYCODE_MEDIA_PREVIOUS)
                }
            }
        }

        @JavascriptInterface
        fun openNotificationAccessSettings() {
            runOnUiThread {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            }
        }
    }
}
