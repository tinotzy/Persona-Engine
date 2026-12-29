#!/usr/bin/env bash
# Executed as ONE script by android-emulator-runner (it splits inline scripts by line).
set -euo pipefail
echo "::notice::Emulator run ${GITHUB_RUN_ID:-local}; source commit ${GITHUB_SHA:-unknown}"
cat apk/source-commit.txt
if [[ -n "${GITHUB_SHA:-}" && "$(cat apk/source-commit.txt)" != "$GITHUB_SHA" ]]; then
  echo '::error::APK artifact commit does not match emulator checkout'; exit 1
fi
(cd apk && sha256sum -c app-debug.apk.sha256)
# Preserve actionable device state on failure instead of just the instrumentation summary.
diagnostics() {
  local code=$?
  if (( code != 0 )); then
    echo "::error::Emulator failed (exit $code) at commit ${GITHUB_SHA:-unknown}"
    adb devices -l || true
    adb shell getprop ro.product.cpu.abi || true
    adb shell getprop sys.boot_completed || true
    adb shell dumpsys package com.minichess.floating | grep -E 'versionName|versionCode|primaryCpuAbi' | head -10 || true
    adb logcat -d -t 500 | grep -E 'Persona|Stockfish|AndroidRuntime|chromium|crash|FATAL EXCEPTION' | tail -80 || true
  fi
}
trap diagnostics EXIT
adb devices -l
step() {
  local label="$1"; shift
  echo "::notice::Persona emulator: $label"
  if ! "$@" > /tmp/persona-step.log 2>&1; then
    echo "::error::${label} failed: $(tail -10 /tmp/persona-step.log | tr '\n' ' ')"
    exit 1
  fi
  tail -5 /tmp/persona-step.log
}
step 'App install' adb install apk/app-debug.apk
step 'Test APK install' adb install test-apk/app-debug-androidTest.apk
step 'Overlay permission' adb shell appops set com.minichess.floating SYSTEM_ALERT_WINDOW allow
adb shell am instrument -w -r com.minichess.floating.test/androidx.test.runner.AndroidJUnitRunner > /tmp/persona-instrument.log 2>&1 || true
cat /tmp/persona-instrument.log
if ! grep -Eq '^OK \(2 tests?\)' /tmp/persona-instrument.log; then
  echo "::error::Instrumentation failed: $(tail -30 /tmp/persona-instrument.log | tr '\n' ' ')"
  exit 1
fi
