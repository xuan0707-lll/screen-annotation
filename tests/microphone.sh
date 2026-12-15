#!/bin/sh
set -eu
cd "$(dirname "$0")"
headers="${NODE_HEADERS:-$(dirname "$(dirname "$(node -p 'process.execPath')")")/include/node}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
export CLANG_MODULE_CACHE_PATH="$work/modules"
xcrun clang++ -std=c++17 -fobjc-arc -framework AppKit -framework ApplicationServices \
  -framework CoreGraphics -framework ScreenCaptureKit -framework AVFoundation \
  -framework CoreMedia -framework CoreVideo -framework CoreImage -framework Vision \
  -I"$headers" -I../native microphone.mm -o "$work/test"
"$work/test"
