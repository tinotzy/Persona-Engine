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

GitHub Actions `.github/workflows/stockfish-android.yml` builds native engines, validates ELF architectures, runs JS tests and Gradle tests, builds and uploads an APK artifact. The official native cross-build and `assembleDebug` succeeded on GitHub Actions run `52385429861`; the **x86_64 Android emulator** installed the APK and passed native search and overlay WebView initialization instrumentation. **ARM devices and physical phones remain untested.** The same CI run also passed an official Stockfish host UCI smoke test (initialization, NNUE load, MultiPV, FEN, depth search and stop). If packaging/execution fails, the app reports an engine error rather than inventing analysis. Consult the workflow logs for build failures.

## Direct Android APK preview (PR #1, not production)

For a user-facing `.apk`, run the workflow manually on this PR branch with
`publish_release=true`. After the Android build and **same-run x86_64 emulator**
pass, CI verifies the APK ZIP structure (`unzip -tq`), Android debug signature
(`apksigner verify`), and packaged native binaries for all three ABIs. It
checks the build commit and APK SHA-256 after downloading the build artifact,
then publishes the `.apk` and `.apk.sha256` as **prerelease assets** targeting
that exact commit. The publish job downloads the public release APK back and
compares its bytes and SHA-256 before it can pass. This does not alter `main`
or mark the release as production.

Download the `.apk` asset **directly** from the prerelease page, not the
GitHub Actions artifact ZIP and not GitHub's automatic "Source code (zip)".
Compare the APK with its matching `.sha256` asset using
`sha256sum -c persona-engine-pr1-<commit>.apk.sha256` on a computer, or
calculate SHA-256 in a trusted Android file manager and compare the 64-digit
hex digest. Then install the APK through Android's package installer or
`adb install persona-engine-pr1-<commit>.apk`. Enable installation from your
browser/file manager if Android asks. The signature is the CI debug key;
upgrades from differently signed builds may require uninstalling the old app
(which removes its data). Do not install if the checksum does not match.

An Android "Kesalahan Data" / invalid stored block while extracting an Actions
artifact does **not** by itself prove the internal APK is corrupt: a truncated
artifact ZIP/download can cause it. The old artifact ZIP could not be
independently downloaded in this sandbox, so its root cause is undetermined.
CI's same-run emulator successfully installed the old APK, but the direct
prerelease and its re-download verification provide a separate distribution
path. The verified direct URL and digest are listed in PR #1 after publishing.

## Build / install

1. Install JDK 17, Android SDK platform 34/build-tools 34, NDK 27.2.12479018; set `ANDROID_NDK_HOME` and `ANDROID_HOME`.
2. Run `scripts/build-stockfish.sh` (requires network access to official Stockfish source and official NNUE networks).
3. Run `./gradlew testDebugUnitTest assembleDebug`. Install `app/build/outputs/apk/debug/app-debug.apk`.
4. Grant "Display over other apps" and turn on the overlay in the launcher. Android 13+ notification permission is requested. The overlay stops when closed or notification action is tapped.

Use `node --test tests/*.test.mjs` to test rules/PGN/FEN/heuristics without Android. Without packaged native binaries, the board can be used for local two-player play, but **Play vs Stockfish and hints are unavailable**.

## Known limitations / verification

Accuracy = round(100 × exp(-max(0, mover-adjusted before CP − after CP) / 180)); mean accuracy is the arithmetic mean of classified moves. This is a heuristic retention metric, **not** Chess.com accuracy or win probability. Classification: Best if played UCI equals engine best at the before position; otherwise Book only for an exact reference position with <40 cp loss, Excellent <15 cp loss, Good <40, Inaccuracy <90, Mistake <180, Blunder ≥180. A known opening never hides a Mistake/Blunder. Mate/unknown positions are excluded. "Brilliant" and "Great" are intentionally not assigned without validated criteria; "Book" requires an exact referenced position and limited cp loss.

This local sandbox has no JDK, Android SDK/NDK, emulator or physical device; GitHub Actions supplies the emulator. **CI built the Android APK and native ARM64/ARMv7/x86_64 executables**, and JS tests passed both locally and in CI; Android x86_64 emulator installation, Stockfish search and overlay WebView initialization passed in manual run `52385429861`; physical phones/ARM execution remain unverified. The official build embeds the version-matched NNUE nets, but the Android test currently confirms successful native UCI search rather than inspecting the embedded net bytes on-device. The CI APK artifact can be downloaded from [run 52385429861](https://github.com/tinotzy/Persona-Engine/actions/runs/52385429861) (binary not committed). Review source is implemented but has not been device-verified; mate lines have no WDL estimate or classification. Full tactical threat search, game persistence, and deeper time/infinite UCI controls remain to be implemented. The WDL heuristic must not be interpreted as a measured real-world probability. Engine strength/depth/threads/hash are clamped for mobile safety. UI and overlay must be tested on an actual phone before release.

## Validation matrix / provenance

- **Host:** Node rule/feature tests and official Stockfish UCI/embedded-NNUE smoke test run in the `android` CI job. Unit and APK build in that same job are **not** Android runtime evidence.
- **Emulator x86_64, API 34:** Run `52385429861` on commit `dcb599114d630ccc0cb0d282a809669426528630` passed two instrumentation tests. This is historical evidence, **not** evidence for newer commits. A fresh `workflow_dispatch` is required after each code change; PR-triggered `emulator-smoke` is deliberately skipped.
- **Physical ARM phone:** No installation or runtime test has been performed. Cross-compilation for ARM does not establish execution on a phone.
- The dispatched emulator job downloads both APKs from its **own** run's build job. It checks `source-commit.txt` against `GITHUB_SHA` and verifies the APK SHA-256 before installation. The instrumentation asserts two **distinct legal** first moves for MultiPV 1 and 2 from the starting position; it also checks bestmove legality, FEN rejection, overlay permission, expansion, and WebView board-module readiness. Failures dump ADB device state and filtered logcat. This is a smoke test, not complete UI automation.
- Get the downloadable APK from the named `persona-engine-debug-apk` artifact of the **same successful run**; the included `source-commit.txt` and `.sha256` let you verify its source and bytes. Artifact IDs, run links, and current-commit result are recorded in the PR description after completion.

## Progress (evidence, 2026-12-28)

Percentages measure the requested scope **and verification**, not lines of code. Items not tested on Android are deliberately below 100%.

| Stage | Progress | Evidence / remaining work |
| --- | ---: | --- |
| Repository audit | 100% | Base tree and remote archive inspected |
| Project structure repair | 80% | CI Gradle and x86_64 emulator pass; physical/ARM pending |
| Stockfish source integration | 85% | CI cross-built 3 ABIs; emulator x86_64 search passed, ARM runtime pending |
| NNUE integration | 80% | Embedded official nets; host verified and emulator native search passed, ARM pending |
| UCI communication | 85% | Host UCI + emulator x86_64 native search passed; UI bridge edge cases pending |
| WDL percentage | 50% | Deterministic heuristic + JS tests; device presentation pending |
| Move classification | 55% | Review adds forced/book only on verifiable evidence; device test pending |
| MultiPV | 80% | Two native PV lines verified on emulator; arrow UI not instrumented |
| Advanced chess features | 70% | Editor, timeline, board insights implemented + Node tests |
| PGN/FEN | 80% | Parser/serializer and strict editor FEN tests pass; Android UX pending |
| Floating engine | 80% | Emulator permission, open and WebView module passed; move/resize behavior not instrumented |
| UI/UX | 55% | Navigation, editor, arrows, context panels; Android usability pending |
| Automated testing | 90% | 11 Node groups; CI Gradle/host UCI and 2 emulator tests passed; ARM/physical pending |
| Android APK build | 90% | CI APK installed on x86_64 emulator; physical install pending |

**Overall:** about **78%** of the full requested overhaul, not a release-ready build.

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
compilation is *not* evidence of emulator/device runtime success. An emulator job must pass before claiming runtime validation; a later run did,
as documented below. This first failure did not run Android instrumentation.

### Emulator attempt

Manual Actions run `52372032698` successfully built APK/native binaries and
compiled instrumentation tests, but its emulator job failed **before tests ran**:
`Timeout waiting for emulator to boot` after the runner's default 600 seconds.
This is not a passed Android runtime test. The workflow now grants `/dev/kvm` access and allows 900 seconds for boot.
The earlier PR run `52372008077` verifies compilation and host UCI only.

The second manual attempt (`52374912971`) also failed before producing
instrumentation results: the emulator action executes each *inline script line*
as a separate `sh -c` command, so a multi-line `if` block caused a shell
syntax error (exit 2). The ADB checks now live in the single invoked
`scripts/emulator-smoke.sh`, which distinguishes installation and test failures
in Actions annotations.

A third manual run (`52377994846`) reached ADB: the app and test APK installed,
and overlay permission was granted. Instrumentation was then rejected by
Android because the test APK had been built in a **different CI job** and thus
used a different debug signing key. The workflow now uploads both APKs built in
the same job and installs that matching pair on the emulator. These failures
must not be described as successful engine/overlay runtime tests.

A later manual run [`52385429861`](https://github.com/tinotzy/Persona-Engine/actions/runs/52385429861)
**passed both Android instrumented tests on an API 34 x86_64 emulator**, including
legal Stockfish bestmove, two actual MultiPV lines, invalid-FEN rejection,
overlay permission/service start and WebView chess module initialization, after
replacing a panel header ImageButton that failed to inflate. This verifies
native UCI search and that the overlay WebView's chess module initialized,
not every button, move review, ARM device, or physical-device lifecycle case.
Its artifacts include `persona-engine-debug-apk` and a separately signed-pair
instrumentation APK. The previous failed attempts are retained above for audit.

### Install / manual Android checklist

1. Download `persona-engine-debug-apk` from run `52385429861` (or a newer
   successful PR build), unzip it, and install `app-debug.apk` with `adb install`.
2. Open Persona Engine, grant overlay permission in Android Settings, turn on
   the floating switch, tap the bubble to open the panel, and try a legal move.
3. Tap **Hint Engine**: confirm real depth/PV/nodes arrive; try MultiPV arrows,
   Stop, Minimize, Expand, Resize and Close. Use **Review Game** after moves.
4. Try FEN/PGN import/export and editor Apply/Cancel, flip and navigate history.
   Report ABI, Android version, and logcat if a native search or overlay fails.

No physical-device test has been performed by this agent.

The updated emulator run `52385429861` again passed with explicit assertions for
MultiPV 1 and 2 and malformed FEN rejection. These are the latest **verified**
Android runtime assertions; no ARM or physical-device result is implied.
