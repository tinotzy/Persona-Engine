#!/usr/bin/env bash
# Official Stockfish 17.1; run in CI with Android NDK 27.2.12479018.
set -euo pipefail
: "${ANDROID_NDK_HOME:?Set ANDROID_NDK_HOME to an installed Android NDK}"
root="$(cd "$(dirname "$0")/.." && pwd)"
work="${RUNNER_TEMP:-/tmp}/persona-stockfish-17.1"
rm -rf "$work"
git clone --depth 1 --branch sf_17.1 https://github.com/official-stockfish/Stockfish.git "$work"
test "$(git -C "$work" rev-parse HEAD)" = '03e27488f3d21d8ff4dbf3065603afa21dbd0ef3'
# net.sh downloads BOTH official version-matched nets; it verifies SHA256 prefixes.
# net.sh uses official-stockfish/networks as a fallback source.
(cd "$work/src" && make net)
export PATH="$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/linux-x86_64/bin:$PATH"
for spec in 'arm64-v8a armv8' 'armeabi-v7a armv7-neon' 'x86_64 x86-64'; do
  read -r abi arch <<< "$spec"
  extra=()
  # Stockfish 17.1 defaults to Android API 16 for armv7; NDK r27 only
  # provides API 21+ wrappers. Our app minSdk is 26.
  if [[ "$abi" == 'armeabi-v7a' ]]; then
    extra=(CXX=armv7a-linux-androideabi21-clang++)
  fi
  (cd "$work/src" && make objclean && make -j2 build ARCH="$arch" COMP=ndk "${extra[@]}")
  out="$root/app/src/main/jniLibs/$abi/libstockfish.so"
  install -D -m 755 "$work/src/stockfish" "$out"
  file "$out"
  case "$abi" in
    arm64-v8a) readelf -h "$out" | grep -q 'AArch64' ;;
    armeabi-v7a) readelf -h "$out" | grep -q 'ARM' ;;
    x86_64) readelf -h "$out" | grep -q 'Advanced Micro Devices X86-64' ;;
  esac
  # The two Stockfish 17.1 NNUE networks are embedded by incbin in network.cpp.
  test "$(stat -c %s "$out")" -gt 1000000
done
