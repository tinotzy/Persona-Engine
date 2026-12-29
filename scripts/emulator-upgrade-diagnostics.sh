#!/usr/bin/env bash
set -euo pipefail
adb devices -l
adb shell getprop ro.product.cpu.abi
adb shell getprop ro.build.version.sdk
echo '::group::Install previous published APK'
adb install -r previous.apk || { echo '::error::Previously released APK failed clean install'; exit 1; }
echo '::endgroup::'
echo '::group::Attempt in-place upgrade with current APK'
set +e
adb install -r apk/app-debug.apk > /tmp/persona-update-result.log 2>&1
code=$?
set -e
cat /tmp/persona-update-result.log
echo '::endgroup::'
if (( code != 0 )); then
  echo "::warning::adb install -r exit $code: $(tr '\n' ' ' < /tmp/persona-update-result.log | cut -c1-900)"
  echo '::warning::Uninstall is diagnostic only, not proof of physical device root cause.'
  adb shell dumpsys package com.minichess.floating | grep -E 'versionCode|versionName|signatures|primaryCpuAbi' | head -20 || true
  adb logcat -d -t 400 | grep -E 'PackageManager|PackageInstaller|INSTALL_FAILED|signature' | tail -50 || true
  adb uninstall com.minichess.floating
  adb install -r apk/app-debug.apk
  echo '::notice::Clean install of current APK succeeded after failed upgrade'
else
  echo '::notice::In-place upgrade of previous published APK succeeded'
fi
