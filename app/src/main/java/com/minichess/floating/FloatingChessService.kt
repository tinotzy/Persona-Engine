package com.minichess.floating

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import org.json.JSONObject
import java.io.File
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.WebSettings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebChromeClient
import android.webkit.ConsoleMessage
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import android.widget.ImageButton
import androidx.core.app.NotificationCompat
import kotlin.math.abs
import android.provider.Settings
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class FloatingChessService : Service() {

    companion object {
        const val ACTION_STOP = "com.minichess.floating.ACTION_STOP"
        const val ACTION_EXPAND = "com.minichess.floating.ACTION_EXPAND"
        private const val CHANNEL_ID = "minichess_floating_channel"
        private const val NOTIF_ID = 1001

        @Volatile
        var isRunning: Boolean = false
            private set
        @Volatile var isPageReady: Boolean = false
            private set
        @Volatile var pageLoaded: Boolean = false
            private set
        @Volatile var isOverlayReady: Boolean = false
            private set
        @Volatile var isPanelExpanded: Boolean = false
            private set
        @Volatile var overlayFailure: String = ""
            private set
        @Volatile var lastWebError: String = ""
            private set
    }

    private lateinit var windowManager: WindowManager
    private lateinit var bubbleView: View
    private lateinit var panelView: View
    private lateinit var bubbleParams: WindowManager.LayoutParams
    private lateinit var panelParams: WindowManager.LayoutParams
    private var webView: WebView? = null
    private var isExpanded = false
    private var pageRequested = false
    private val mainHandler = Handler(Looper.getMainLooper())
    private var stockfish: StockfishUciEngine? = null
    private val engineWorker = Executors.newSingleThreadExecutor()
    private val watchdog = Executors.newSingleThreadScheduledExecutor()
    @Volatile private var requestedId = -1
    @Volatile private var completedId = -1

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        isPageReady = false
        pageLoaded = false
        isOverlayReady = false
        isPanelExpanded = false
        overlayFailure = ""
        lastWebError = ""
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        createNotificationChannel()
        startForeground(NOTIF_ID, buildNotification())
        if (!Settings.canDrawOverlays(this)) { stopSelf(); return }
        try {
            setupOverlays()
            isOverlayReady = true
        } catch (e: Exception) {
            overlayFailure = e.toString().take(400)
            android.util.Log.e("Persona", "Overlay failed", e)
            stopSelf()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (intent?.action == ACTION_EXPAND && isOverlayReady) expandPanel()
        return START_NOT_STICKY
    }

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    private fun setupOverlays() {
        val inflater = LayoutInflater.from(this)
        bubbleView = inflater.inflate(R.layout.layout_floating_bubble, null)
        panelView = inflater.inflate(R.layout.layout_floating_panel, null)

        val overlayType = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY

        bubbleParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 24
            y = 260
        }

        val density = resources.displayMetrics.density
        panelParams = WindowManager.LayoutParams(
            minOf((332 * density).toInt(), resources.displayMetrics.widthPixels - (16 * density).toInt()),
            minOf((460 * density).toInt(), resources.displayMetrics.heightPixels - (80 * density).toInt()),
            overlayType,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 20
            y = 180
        }

        // WebView memuat MiniChess lokal dari folder assets
        webView = panelView.findViewById<WebView>(R.id.chessWebView).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.cacheMode = WebSettings.LOAD_NO_CACHE
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            val loader = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this@FloatingChessService)).build()
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(message: ConsoleMessage?): Boolean {
                    if (message?.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                        lastWebError = "${message.sourceId()}:${message.lineNumber()} ${message.message()}".take(400)
                        android.util.Log.e("PersonaWebView", lastWebError)
                    }
                    return super.onConsoleMessage(message)
                }
            }
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    pageLoaded = true
                    super.onPageFinished(view, url)
                }
                override fun onReceivedError(view: WebView?, request: WebResourceRequest?, error: android.webkit.WebResourceError?) {
                    if (request?.isForMainFrame == true) lastWebError = "Main page error: ${error?.description}".take(400)
                    super.onReceivedError(view, request, error)
                }
                override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                    val uri = request?.url ?: return null
                    val path = uri.path.orEmpty()
                    // Some Android WebView versions do not know the .mjs MIME type.
                    // ES modules require a JavaScript MIME type, not text/plain.
                    if (uri.host == "appassets.androidplatform.net" && path.startsWith("/assets/minichess/") &&
                        path.endsWith(".mjs") && !path.contains("..")) {
                        return try {
                            WebResourceResponse("text/javascript", "UTF-8",
                                assets.open(path.removePrefix("/assets/")))
                        } catch (_: Exception) { null }
                    }
                    return loader.shouldInterceptRequest(uri)
                }
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean =
                    request?.url?.host != "appassets.androidplatform.net"
            }
            addJavascriptInterface(StockfishBridge(), "AndroidStockfish")
        }

        initializeStockfish()

        // Tombol Minimize ke bubble
        panelView.findViewById<ImageButton>(R.id.btnMinimize).setOnClickListener {
            collapseToBubble()
        }

        // Tombol Tutup / Matikan Service (OFF)
        panelView.findViewById<ImageButton>(R.id.btnClose).setOnClickListener {
            stopSelf()
        }
        panelView.findViewById<ImageButton>(R.id.btnResize).setOnClickListener {
            val expanded = panelParams.width > (350 * density).toInt()
            panelParams.width = minOf(((if (expanded) 332 else 420) * density).toInt(), resources.displayMetrics.widthPixels - (16 * density).toInt())
            panelParams.height = minOf(((if (expanded) 460 else 620) * density).toInt(), resources.displayMetrics.heightPixels - (80 * density).toInt())
            panelParams.x = panelParams.x.coerceIn(0, (resources.displayMetrics.widthPixels - panelParams.width).coerceAtLeast(0))
            panelParams.y = panelParams.y.coerceIn(0, (resources.displayMetrics.heightPixels - panelParams.height).coerceAtLeast(0))
            if (panelView.parent != null) windowManager.updateViewLayout(panelView, panelParams)
        }

        // Geser bubble & ketuk untuk membuka panel
        attachDragHandler(bubbleView, bubbleParams, onTap = { expandPanel() })

        // Geser panel lewat header bar
        val dragHandle = panelView.findViewById<View>(R.id.panelHeader)
        attachDragHandler(dragHandle, panelParams, targetView = panelView, onTap = null)

        // Tampilkan bubble terlebih dulu
        windowManager.addView(bubbleView, bubbleParams)
    }


    private inner class StockfishBridge {
        @JavascriptInterface
        fun pageReady() { isPageReady = true }

        @JavascriptInterface
        fun analyze(id: Int, fen: String, depth: Int, multiPv: Int, threads: Int, hash: Int, skill: Int) {
            requestedId = id
            engineWorker.execute {
                if (id != requestedId) return@execute
                try {
                    stockfish?.analyze(id, fen, depth, multiPv, threads, hash, skill)
                    watchdog.schedule({
                        if (id == requestedId && id != completedId && stockfish?.isSearching() == true) {
                            stockfish?.stopSearch()
                            jsCall("onStockfishError", "$id,${JSONObject.quote("Batas 60 detik analisis tercapai; engine dihentikan")}")
                            watchdog.schedule({
                                if (id == requestedId && stockfish?.isSearching() == true) stockfish?.close()
                            }, 5, TimeUnit.SECONDS)
                        }
                    }, 60, TimeUnit.SECONDS)
                }
                catch (e: Exception) { if (id == requestedId) jsCall("onStockfishError", "$id,${JSONObject.quote(e.message ?: "Engine error")}") }
            }
        }

        @JavascriptInterface
        fun stop() { requestedId = -1; stockfish?.stopSearch() }
    }

    private fun jsCall(function: String, payload: String) {
        mainHandler.post { webView?.evaluateJavascript("window.$function($payload)", null) }
    }

    private fun initializeStockfish() {
        val binary = File(applicationInfo.nativeLibraryDir, "libstockfish.so")
        stockfish = StockfishUciEngine(
            executable = binary,
            onInfo = { id, info -> jsCall("onStockfishInfo", "$id,$info") },
            onBestMove = { id, move -> completedId = id; jsCall("onStockfishBestMove", "$id,${JSONObject.quote(move)}") },
            onError = { message -> jsCall("onStockfishError", "$requestedId,${JSONObject.quote(message)}") }
        )
        // Start lazily on the first analysis request, not while the floating panel is idle.
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun attachDragHandler(
        handle: View,
        params: WindowManager.LayoutParams,
        targetView: View = handle,
        onTap: (() -> Unit)?
    ) {
        var initialX = 0
        var initialY = 0
        var touchX = 0f
        var touchY = 0f
        var moved = false

        handle.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    touchX = event.rawX
                    touchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - touchX).toInt()
                    val dy = (event.rawY - touchY).toInt()
                    if (abs(dx) > 8 || abs(dy) > 8) moved = true
                    val width = if (params.width > 0) params.width else (58 * resources.displayMetrics.density).toInt()
                    val height = if (params.height > 0) params.height else (58 * resources.displayMetrics.density).toInt()
                    params.x = (initialX + dx).coerceIn(0, (resources.displayMetrics.widthPixels - width).coerceAtLeast(0))
                    params.y = (initialY + dy).coerceIn(0, (resources.displayMetrics.heightPixels - height).coerceAtLeast(0))
                    if (targetView.parent != null) {
                        windowManager.updateViewLayout(targetView, params)
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved && onTap != null) onTap()
                    true
                }
                else -> false
            }
        }
    }

    private fun expandPanel() {
        if (isExpanded) return
        if (bubbleView.parent != null) windowManager.removeView(bubbleView)
        if (panelView.parent == null) windowManager.addView(panelView, panelParams)
        isExpanded = true
        isPanelExpanded = true
        if (!pageRequested) {
            pageRequested = true
            webView?.loadUrl("https://appassets.androidplatform.net/assets/minichess/index.html")
        }
    }

    private fun collapseToBubble() {
        if (!isExpanded) return
        if (panelView.parent != null) windowManager.removeView(panelView)
        if (bubbleView.parent == null) windowManager.addView(bubbleView, bubbleParams)
        isExpanded = false
        isPanelExpanded = false
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Persona Engine overlay",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Notifikasi saat papan catur mengambang aktif"
            }
            val nm = getSystemService(NotificationManager::class.java)
            nm.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val openAppIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE
        )
        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, FloatingChessService::class.java).apply { action = ACTION_STOP },
            PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_compass)
            .setContentTitle("Persona Engine aktif")
            .setContentText("Ketuk bubble di layar untuk membuka papan analisis.")
            .setContentIntent(openAppIntent)
            .setOngoing(true)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Matikan", stopIntent)
            .build()
    }

    override fun onDestroy() {
        super.onDestroy()
        isRunning = false
        isOverlayReady = false
        isPanelExpanded = false
        isPageReady = false
        pageLoaded = false
        try {
            if (::bubbleView.isInitialized && bubbleView.parent != null) {
                windowManager.removeView(bubbleView)
            }
            if (::panelView.isInitialized && panelView.parent != null) {
                windowManager.removeView(panelView)
            }
        } catch (_: Exception) {}

        requestedId = -1
        watchdog.shutdownNow()
        engineWorker.shutdownNow()
        val engine = stockfish
        stockfish = null
        Thread({ engine?.close() }, "Stockfish-cleanup").start()
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
    }
}
