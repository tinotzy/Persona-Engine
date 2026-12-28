#!/usr/bin/env bash
# Executed as ONE script by android-emulator-runner (it splits inline scripts by line).
set -euo pipefail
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
step 'Test APK install' adb install app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
step 'Overlay permission' adb shell appops set com.minichess.floating SYSTEM_ALERT_WINDOW allow
adb shell am instrument -w -r com.minichess.floating.test/androidx.test.runner.AndroidJUnitRunner > /tmp/persona-instrument.log 2>&1 || true
cat /tmp/persona-instrument.log
if ! grep -Eq '^OK \(2 tests?\)' /tmp/persona-instrument.log; then
  echo "::error::Instrumentation failed: $(tail -30 /tmp/persona-instrument.log | tr '\n' ' ')"
  exit 1
fi
