package com.minichess.floating

import android.content.Intent
import android.provider.Settings
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import java.util.concurrent.ConcurrentHashMap

/** Requires an emulator/device with the compiled ABI engine installed. Never a fake process. */
@RunWith(AndroidJUnit4::class)
class AndroidEngineTest {
    private val app get() = InstrumentationRegistry.getInstrumentation().targetContext

    @Test fun nativeStockfishSearchAndStop() {
        val binary = File(app.applicationInfo.nativeLibraryDir, "libstockfish.so")
        assertTrue("Missing ABI binary: ${binary.absolutePath}", binary.isFile && binary.canExecute())
        val best = AtomicReference<String?>(null)
        val error = AtomicReference<String?>(null)
        val done = CountDownLatch(1)
        val legal = ('a'..'h').flatMap { f -> listOf("${f}2${f}3", "${f}2${f}4") } +
            listOf("b1a3", "b1c3", "g1f3", "g1h3")
        val variations = ConcurrentHashMap<Int, String>()
        val engine = StockfishUciEngine(binary,
            onInfo = { id, info ->
                if (id == 1 && info.optInt("depth") >= 1) {
                    val first = info.optString("pv").split(' ').firstOrNull()
                    if (first in legal) variations[info.optInt("multipv")] = first!!
                }
            },
            onBestMove = { _, move -> best.set(move); done.countDown() },
            onError = { message -> error.set(message); done.countDown() })
        try {
            engine.start() // Includes real uci/isready handshake.
            engine.analyze(1, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 4, 2, 1, 16, 20)
            assertTrue("Engine timed out", done.await(30, TimeUnit.SECONDS))
            assertNull("Engine/NNUE error: ${error.get()}", error.get())
            assertNotNull("No bestmove", best.get())
            val move = best.get()!!
            assertTrue("Illegal initial move: $move", move in legal)
            assertTrue("Missing two distinct legal MultiPV first moves: $variations",
                variations[1] != null && variations[2] != null && variations[1] != variations[2])
            try {
                engine.analyze(3, "invalid fen", 4, 1, 1, 16, 20)
                fail("Malformed FEN was accepted")
            } catch (_: IllegalArgumentException) { /* Validated before UCI position command. */ }
            engine.analyze(2, "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 14, 1, 1, 16, 20)
            engine.stopSearch()
        } finally { engine.close() }
    }

    @Test fun overlayPermissionAndLifecycle() {
        assertTrue("Grant overlay via appops before this test", Settings.canDrawOverlays(app))
        val intent = Intent(app, FloatingChessService::class.java)
        app.startForegroundService(intent)
        try {
            val deadline = System.currentTimeMillis() + 8000
            while (!FloatingChessService.isOverlayReady && System.currentTimeMillis() < deadline) Thread.sleep(100)
            assertTrue("Overlay failed: ${FloatingChessService.overlayFailure}", FloatingChessService.isOverlayReady)
            // The bubble intentionally keeps the WebView idle until the panel opens.
            app.startService(Intent(app, FloatingChessService::class.java).apply {
                action = FloatingChessService.ACTION_EXPAND
            })
            val panelDeadline = System.currentTimeMillis() + 4000
            while (!FloatingChessService.isPanelExpanded && System.currentTimeMillis() < panelDeadline) Thread.sleep(100)
            assertTrue("Overlay panel did not expand: ${FloatingChessService.overlayFailure}", FloatingChessService.isPanelExpanded)
            val pageDeadline = System.currentTimeMillis() + 10000
            while (!FloatingChessService.isPageReady && System.currentTimeMillis() < pageDeadline) Thread.sleep(100)
            assertTrue("WebView module not ready; pageLoaded=${FloatingChessService.pageLoaded}; error=${FloatingChessService.lastWebError}", FloatingChessService.isPageReady)
            assertTrue("Overlay service stopped after loading", FloatingChessService.isRunning)
        } finally {
            app.stopService(intent)
        }
    }
}
