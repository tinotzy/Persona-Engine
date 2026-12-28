package com.minichess.floating

import org.json.JSONObject
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicReference

/** One native process per overlay. All slow operations must run off the Android main thread. */
class StockfishUciEngine(
    private val executable: File,
    private val onInfo: (Int, JSONObject) -> Unit,
    private val onBestMove: (Int, String) -> Unit,
    private val onError: (String) -> Unit
) {
    private var process: Process? = null
    private var writer: java.io.BufferedWriter? = null
    private var reader: Thread? = null
    private var uciOk = CountDownLatch(1)
    private var readyOk = CountDownLatch(1)
    private var finished = CountDownLatch(0)
    private val active = AtomicBoolean(false)
    private val failure = AtomicReference<String?>(null)
    @Volatile private var searchId = -1
    @Volatile private var canceled = false

    @Synchronized private fun send(command: String) {
        val out = writer ?: throw IllegalStateException("Engine not started")
        out.write(command); out.newLine(); out.flush()
    }

    fun start() {
        if (active.get()) return
        if (process != null) close()
        if (!executable.isFile || !executable.canExecute()) throw IllegalStateException("Binary Stockfish tidak tersedia / tidak executable untuk ABI ini")
        try {
            uciOk = CountDownLatch(1); readyOk = CountDownLatch(1); failure.set(null)
            process = ProcessBuilder(executable.absolutePath).redirectErrorStream(true).start()
            writer = process!!.outputStream.bufferedWriter()
            active.set(true)
            reader = Thread({ readLoop() }, "Stockfish-reader").apply { isDaemon = true; start() }
            send("uci")
            if (!uciOk.await(8, TimeUnit.SECONDS)) throw IllegalStateException("UCI timeout")
            send("setoption name Threads value 1")
            send("setoption name Hash value 16")
            send("isready")
            if (!readyOk.await(8, TimeUnit.SECONDS)) throw IllegalStateException("isready timeout")
            if (process?.isAlive != true) throw IllegalStateException("Engine exited during startup")
            failure.get()?.let { throw IllegalStateException(it) }
            send("ucinewgame")
        } catch (e: Exception) {
            close()
            throw IllegalStateException("Stockfish gagal: ${e.message}", e)
        }
    }

    // The prior search is drained BEFORE issuing a new position: a stale bestmove
    // must never be mistaken for the response to the new position.
    fun analyze(id: Int, fen: String, depth: Int, multiPv: Int, threads: Int, hash: Int, skill: Int) {
        validateFenSyntax(fen)
        start()
        val old = finished
        if (old.count > 0) {
            canceled = true
            send("stop")
            if (!old.await(5, TimeUnit.SECONDS)) throw IllegalStateException("Engine tidak merespons stop")
        }
        failure.get()?.let { throw IllegalStateException(it) }
        send("setoption name Threads value ${threads.coerceIn(1, 2)}")
        send("setoption name Hash value ${hash.coerceIn(8, 64)}")
        send("setoption name Skill Level value ${skill.coerceIn(0, 20)}")
        send("setoption name MultiPV value ${multiPv.coerceIn(1, 5)}")
        searchId = id
        canceled = false
        finished = CountDownLatch(1)
        send("position fen $fen")
        send("go depth ${depth.coerceIn(4, 24)}")
    }

    fun isSearching(): Boolean = active.get() && finished.count > 0

    private fun validateFenSyntax(fen: String) {
        require(fen.length < 128 && !fen.contains('\n') && !fen.contains('\r')) { "FEN terlalu panjang / karakter tidak valid" }
        val p = fen.trim().split(Regex("\\s+"))
        require(p.size == 6 && p[1] in listOf("w", "b") &&
            p[2].matches(Regex("-|K?Q?k?q?")) &&
            p[3].matches(Regex("-|[a-h][36]")) &&
            (p[4].toIntOrNull() ?: -1) >= 0 && (p[5].toIntOrNull() ?: 0) >= 1) { "FEN tidak valid" }
        val rows = p[0].split('/')
        require(rows.size == 8 && rows.all { row ->
            row.matches(Regex("[1-8prnbqkPRNBQK]+")) && row.sumOf { ch -> if (ch in '1'..'8') ch.digitToInt() else 1 } == 8
        } && p[0].count { it == 'K' } == 1 && p[0].count { it == 'k' } == 1) { "FEN papan tidak valid" }
    }

    fun stopSearch() {
        if (active.get() && finished.count > 0) {
            canceled = true
            try { send("stop") } catch (_: Exception) { }
        }
    }

    private fun readLoop() {
        try {
            process!!.inputStream.bufferedReader().useLines { lines ->
                lines.forEach { line ->
                    when {
                        line == "uciok" -> uciOk.countDown()
                        line == "readyok" -> readyOk.countDown()
                        line.contains("ERROR:", true) || line.contains("Failed to load", true) -> {
                            failure.set(line.take(200)); onError(line.take(200)); finished.countDown()
                        }
                        line.startsWith("info ") && !canceled -> parseInfo(line)?.let { onInfo(searchId, it) }
                        line.startsWith("bestmove ") -> {
                            val id = searchId
                            val move = line.split(' ').getOrNull(1).orEmpty()
                            val wasCanceled = canceled
                            finished.countDown()
                            if (!wasCanceled && move.matches(Regex("[a-h][1-8][a-h][1-8][qrbn]?"))) onBestMove(id, move)
                        }
                    }
                }
            }
        } catch (e: Exception) { if (active.get()) onError("Stockfish stream: ${e.message}") }
        finally {
            uciOk.countDown(); readyOk.countDown(); finished.countDown()
            if (active.get()) onError("Stockfish berhenti tiba-tiba")
            active.set(false)
        }
    }

    private fun parseInfo(line: String): JSONObject? {
        val t = line.split(Regex("\\s+"))
        fun v(key: String): String? = t.indexOf(key).takeIf { it >= 0 }?.let { t.getOrNull(it + 1) }
        val depth = v("depth")?.toIntOrNull() ?: return null
        val si = t.indexOf("score")
        val type = t.getOrNull(si + 1)?.takeIf { si >= 0 && it in listOf("cp", "mate") } ?: return null
        val score = t.getOrNull(si + 2)?.toIntOrNull() ?: return null
        val pv = t.indexOf("pv").takeIf { it >= 0 }?.let { t.drop(it + 1).take(16).joinToString(" ") } ?: ""
        return JSONObject().apply {
            put("depth", depth); put("multipv", v("multipv")?.toIntOrNull() ?: 1)
            put("scoreType", type); put("score", score); put("nodes", v("nodes")?.toLongOrNull() ?: 0)
            put("nps", v("nps")?.toLongOrNull() ?: 0); put("hashfull", v("hashfull")?.toIntOrNull() ?: 0)
            put("time", v("time")?.toLongOrNull() ?: 0); put("pv", pv)
        }
    }

    fun close() {
        canceled = true
        active.set(false)
        try { send("quit") } catch (_: Exception) { }
        try { writer?.close() } catch (_: Exception) { }
        process?.destroy()
        try { if (process?.waitFor(500, TimeUnit.MILLISECONDS) == false) process?.destroyForcibly() } catch (_: Exception) { }
        finished.countDown()
        process = null; writer = null
    }
}
