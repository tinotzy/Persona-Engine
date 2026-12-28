# Persona Engine

**Developer:** TinoXD · Android overlay chessboard and honest Stockfish analysis.

## Audit / current state

The branch base contained **only** a README; the archive referenced by it was absent. The remote repository's `minichess-floating-stockfish-nnue.zip` was inspected and restored into the repository root. Its custom JavaScript chess engine had no validated FEN/PGN or repetition handling, and its "fallback" produced analysis not from Stockfish. Its UCI bridge ran blocking initialization on the WebView bridge thread and could attribute a stale `bestmove` to a new position. The old workflow downloaded an unpinned release and pushed binaries to the repository. Those paths were replaced; the old `engine.js` is retained as historical source but **not loaded**. No fake score or binary is shipped.

## Implemented source

- Floating bubble/panel with minimize, drag and close, overlay permission and notification/foreground service.
- Legal moves (including check, mate, stalemate, castling, en passant, promotion, threefold and fifty-move), tap and pointer drag, board flip, move history, undo, FEN import/export and PGN import/export via vendored chess.js 1.4.0 (BSD-2-Clause, license in `vendor/LICENSE`).
- Android-only Stockfish UCI process; lazy background start, `uci`/`isready` handshake, `ucinewgame`, `position fen`, depth search, stop, quit, bounded Threads/Hash/Skill/MultiPV. MultiPV scores, PV, nodes, NPS, hashfull, time and depth are displayed only when received from the engine. Illegal UCI moves are rejected by the chess rules layer. No browser engine fallback.
- Win/draw/loss **heuristic estimates** only when an actual centipawn score is received; not calibrated outcome probabilities. The review button searches each before/after position at the configured depth and displays centipawn loss, best move, classification, WDL deltas, a graph and a per-side mean retained-score estimate. Review is cancellable; mate scores remain unclassified. Mate scores intentionally have no percentage.

## Architecture

`FloatingChessService.kt` owns the WebView overlay and a single process. `StockfishUciEngine.kt` reads UCI on a reader thread and performs startup/search off the UI thread. Search IDs and FEN checks reject stale UI results. `rules.mjs` adapts chess.js to the existing board. WebViewAssetLoader serves local ES modules via a same-origin HTTPS asset URL. No Internet permission or cloud engine is used.

## Stockfish NNUE build

`./scripts/build-stockfish.sh` clones **official-stockfish/Stockfish** tag `sf_17.1`, verifies commit `03e27488f3d21d8ff4dbf3065603afa21dbd0ef3`, downloads its two matching NNUE nets through Stockfish's `make net` (SHA256-prefix validated), and cross-compiles with NDK 27.2.12479018 for arm64-v8a, armeabi-v7a and x86_64. Stockfish embeds both nets into its executable (`incbin`); there are no separate runtime assets. Executables are installed as `libstockfish.so` in ABI-specific `jniLibs` for Android extraction to `nativeLibraryDir`. They are **not** JNI shared libraries; Android launches them via `ProcessBuilder`. `useLegacyPackaging` ensures extraction. No binaries are currently committed. Do not distribute the app without the corresponding Stockfish GPL-3.0-or-later source/license and the chess.js license.

GitHub Actions `.github/workflows/stockfish-android.yml` builds native engines, validates ELF architectures, runs JS tests and Gradle tests, builds and uploads an APK artifact. The official native cross-build and `assembleDebug` succeeded on GitHub Actions run `52367049898`; the binary/NNUE path has **not been validated on a real Android device**. The same CI run also passed an official Stockfish host UCI smoke test (initialization, NNUE load, MultiPV, FEN, depth search and stop). If packaging/execution fails, the app reports an engine error rather than inventing analysis. Consult the workflow logs for build failures.

## Build / install

1. Install JDK 17, Android SDK platform 34/build-tools 34, NDK 27.2.12479018; set `ANDROID_NDK_HOME` and `ANDROID_HOME`.
2. Run `scripts/build-stockfish.sh` (requires network access to official Stockfish source and official NNUE networks).
3. Run `./gradlew testDebugUnitTest assembleDebug`. Install `app/build/outputs/apk/debug/app-debug.apk`.
4. Grant "Display over other apps" and turn on the overlay in the launcher. Android 13+ notification permission is requested. The overlay stops when closed or notification action is tapped.

Use `node --test tests/*.test.mjs` to test rules/PGN/FEN/heuristics without Android. Without packaged native binaries, the board can be used for local two-player play, but **Play vs Stockfish and hints are unavailable**.

## Known limitations / verification

Accuracy = round(100 × exp(-max(0, mover-adjusted before CP − after CP) / 180)); mean accuracy is the arithmetic mean of classified moves. This is a heuristic retention metric, **not** Chess.com accuracy or win probability. Classification: Best if played UCI equals engine best at the before position; otherwise Excellent <15 cp loss, Good <40, Inaccuracy <90, Mistake <180, Blunder ≥180. Mate/unknown positions are excluded. "Brilliant", "Great" and "Book" are intentionally not assigned without validated criteria.

This sandbox has no JDK, Android SDK/NDK, emulator or device. **CI built the Android APK and native ARM64/ARMv7/x86_64 executables**, and JS tests passed both locally and in CI; Android installation, overlay behavior and execution of Stockfish on a device remain unverified. No claim of running Android NNUE is made. The CI APK artifact can be downloaded from the Actions run (binary not committed). Review source is implemented but has not been device-verified; mate lines have no WDL estimate or classification. Arrows, threat detection, opening recognition, redo, setup editor, save/load and deeper time/infinite UCI controls remain to be implemented. The WDL heuristic must not be interpreted as a measured real-world probability. Engine strength/depth/threads/hash are clamped for mobile safety. UI and overlay must be tested on an actual phone before release.

## Progress (local evidence, 2026-12-28)

Percentages measure the requested scope **and verification**, not lines of code. Items not tested on Android are deliberately below 100%.

| Stage | Progress | Evidence / remaining work |
| --- | ---: | --- |
| Repository audit | 100% | Base tree and remote archive inspected |
| Project structure repair | 65% | Restored sources and wrapper; Gradle not executable here |
| Stockfish source integration | 70% | CI cross-built 3 ABIs; Android execution unverified |
| NNUE integration | 75% | CI compiled embedded official nets; device loading unverified |
| UCI communication | 70% | Background bridge; host UCI test passed; device bridge test pending |
| WDL percentage | 50% | Deterministic heuristic + JS tests; device presentation pending |
| Move classification | 45% | Tested helper used by review; native/device verification pending |
| MultiPV | 45% | UCI option/parsing/display, native test pending |
| Advanced chess features | 50% | Legal rules tested; review source exists, editor absent |
| PGN/FEN | 70% | Parser/serializer tests pass; Android clipboard UX pending |
| Floating engine | 45% | Service source preserved/improved; device test pending |
| UI/UX | 40% | Existing board, settings and graph controls; usability test pending |
| Automated testing | 70% | 5 Node groups + CI Gradle passed; host UCI test passed; device tests pending |
| Android APK build | 80% | CI debug APK artifact exists; device install unverified |

**Overall:** about **65%** of the full requested overhaul, not a release-ready build.
