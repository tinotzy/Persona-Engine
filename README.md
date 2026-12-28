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

Accuracy = round(100 × exp(-max(0, mover-adjusted before CP − after CP) / 180)); mean accuracy is the arithmetic mean of classified moves. This is a heuristic retention metric, **not** Chess.com accuracy or win probability. Classification: Best if played UCI equals engine best at the before position; otherwise Book only for an exact reference position with <40 cp loss, Excellent <15 cp loss, Good <40, Inaccuracy <90, Mistake <180, Blunder ≥180. A known opening never hides a Mistake/Blunder. Mate/unknown positions are excluded. "Brilliant", "Great" and "Book" are intentionally not assigned without validated criteria.

This sandbox has no JDK, Android SDK/NDK, emulator or device. **CI built the Android APK and native ARM64/ARMv7/x86_64 executables**, and JS tests passed both locally and in CI; Android installation, overlay behavior and execution of Stockfish on a device remain unverified. No claim of running Android NNUE is made. The CI APK artifact can be downloaded from the Actions run (binary not committed). Review source is implemented but has not been device-verified; mate lines have no WDL estimate or classification. Full tactical threat search, game persistence, and deeper time/infinite UCI controls remain to be implemented. The WDL heuristic must not be interpreted as a measured real-world probability. Engine strength/depth/threads/hash are clamped for mobile safety. UI and overlay must be tested on an actual phone before release.

## Progress (local evidence, 2026-12-28)

Percentages measure the requested scope **and verification**, not lines of code. Items not tested on Android are deliberately below 100%.

| Stage | Progress | Evidence / remaining work |
| --- | ---: | --- |
| Repository audit | 100% | Base tree and remote archive inspected |
| Project structure repair | 75% | CI Gradle passes; runtime test pending |
| Stockfish source integration | 70% | CI cross-built 3 ABIs; Android execution unverified |
| NNUE integration | 75% | CI compiled embedded official nets; device loading unverified |
| UCI communication | 70% | Background bridge; host UCI test passed; device bridge test pending |
| WDL percentage | 50% | Deterministic heuristic + JS tests; device presentation pending |
| Move classification | 55% | Review adds forced/book only on verifiable evidence; device test pending |
| MultiPV | 65% | UCI option, legal PV arrows, host test; Android runtime pending |
| Advanced chess features | 70% | Editor, timeline, board insights implemented + Node tests |
| PGN/FEN | 80% | Parser/serializer and strict editor FEN tests pass; Android UX pending |
| Floating engine | 55% | Resize, bounds, watchdog and lifecycle changes; emulator pending |
| UI/UX | 55% | Navigation, editor, arrows, context panels; Android usability pending |
| Automated testing | 75% | 10 Node groups; CI APK and host UCI passed earlier; Android tests pending |
| Android APK build | 80% | CI debug APK artifact exists; device install unverified |

**Overall:** about **72%** of the full requested overhaul, not a release-ready build.

## Additional features in progress (PR #1)

The position editor now holds a draft separately from the game. Pick a piece or
Move/Delete in its palette, tap or drag on the board, set side-to-move, castling
rights and en-passant, then Apply. FEN validation checks king count, adjacency,
castling pieces, pawn ranks and en-passant pawn history before replacing the
current game; Cancel leaves it unchanged. Imported FEN gets the same checks.
Undo/Redo and move-list navigation use the chess.js timeline. A new move at an
older ply discards the redo branch. Changing position cancels engine requests,
clears stale arrows and displays an unknown evaluation until a matching result
is available. "Lanjut Bot" explicitly resumes the engine when it is its turn.

MultiPV arrows represent only legal first PV moves at the *current* FEN. They
rotate on board flip and can be disabled. Board insights show geometrical attack/defense (pinned attackers may not have a legal capture), material, one-ply legal checks and immediate mates; an attacked piece is not necessarily lost. Endgame phase is a material heuristic and the
outcome is never inferred from material alone. Opening names require an exact
position in the pinned Lichess CC0 opening database; otherwise the UI says
"Unknown Opening". See `scripts/README-openings.md` for provenance.

`app/src/androidTest` contains **real** ABI/UCI engine and overlay lifecycle
instrumentation tests. CI compiles them, but they run on an emulator only for a
manual `workflow_dispatch` of the Android workflow. A green host smoke test or
compilation is *not* evidence of emulator/device runtime success. The emulator
job must pass before claiming runtime validation.

### Emulator attempt

Manual Actions run `52372032698` successfully built APK/native binaries and
compiled instrumentation tests, but its emulator job failed **before tests ran**:
`Timeout waiting for emulator to boot` after the runner's default 600 seconds.
This is not a passed Android runtime test. The workflow now grants `/dev/kvm`
access and allows 900 seconds for boot on a subsequent manual run; if that
also fails, test on a local emulator or physical device. CI success on PR
`52372008077` verifies compilation and host UCI only.

The second manual attempt (`52374912971`) also failed before producing
instrumentation results: the emulator action executes each *inline script line*
as a separate `sh -c` command, so a multi-line `if` block caused a shell
syntax error (exit 2). The ADB checks now live in the single invoked
`scripts/emulator-smoke.sh`; the next manual run will distinguish installation
failures from test failures in Actions annotations.

A third manual run (`52377994846`) reached ADB: the app and test APK installed,
and overlay permission was granted. Instrumentation was then rejected by
Android because the test APK had been built in a **different CI job** and thus
used a different debug signing key. The workflow now uploads both APKs built in
the same job and installs that matching pair on the emulator. These failures
must not be described as successful engine/overlay runtime tests.
