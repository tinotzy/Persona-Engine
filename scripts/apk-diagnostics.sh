#!/usr/bin/env bash
# Run on the Android SDK CI host; keep complete metadata in job logs.
set -euo pipefail
apk="${1:?APK path required}"
sdk="${ANDROID_HOME:?SDK required}"
aapt="$sdk/build-tools/34.0.0/aapt"
apkanalyzer="$sdk/cmdline-tools/latest/bin/apkanalyzer"
apksigner="$sdk/build-tools/34.0.0/apksigner"
case "$apk" in /*) ;; *) apk="$PWD/$apk" ;; esac
printf 'APK bytes: %s\n' "$(stat -c %s "$apk")"
sha256sum "$apk"
unzip -tq "$apk"
"$aapt" dump badging "$apk" | grep -E "^(package:|sdkVersion:|targetSdkVersion:|native-code:|application-label:)" | tee /tmp/persona-badging.txt
echo "::notice::APK metadata: $(tr '\n' ' ' < /tmp/persona-badging.txt | cut -c1-900)"
"$apkanalyzer" manifest application-id "$apk"
"$apkanalyzer" manifest min-sdk "$apk"
"$apkanalyzer" manifest target-sdk "$apk"
"$apkanalyzer" manifest print "$apk" > /tmp/persona-merged-manifest.xml
sed -n '1,55p' /tmp/persona-merged-manifest.xml
"$apksigner" verify --verbose --print-certs "$apk"
for abi in ${PERSONA_EXPECTED_ABIS:-arm64-v8a armeabi-v7a x86_64}; do
  out="${RUNNER_TEMP:-/tmp}/persona-$abi-stockfish.so"
  unzip -p "$apk" "lib/$abi/libstockfish.so" > "$out"
  test -s "$out"
  file "$out"
  readelf -h "$out" | grep -E '(Class:|Type:|Machine:|Entry point address:)' | tee /tmp/persona-elf-header.txt
  echo "::notice::$abi ELF $(tr '\n' ' ' < /tmp/persona-elf-header.txt | cut -c1-350)"
  readelf -l "$out" | grep -A1 INTERP || true
  readelf -d "$out" | grep NEEDED || true
done
