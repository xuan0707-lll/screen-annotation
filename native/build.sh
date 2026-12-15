#!/bin/sh
set -eu
cd "$(dirname "$0")"
node_path=$(node -p 'process.execPath')
headers="${NODE_HEADERS:-$(dirname "$(dirname "$node_path")")/include/node}"
if [ ! -r "$headers/node_api.h" ]; then
  printf 'Set NODE_HEADERS to the directory containing node_api.h\n' >&2
  exit 1
fi
arch="${1:-$(uname -m)}"
if [ "$arch" != arm64 ]; then
  echo "此版本仅面向 Apple 芯片 Mac，请使用 arm64 构建。" >&2
  exit 1
fi
target="$(node -p "require('../package.json').build.mac.minimumSystemVersion")"
export CLANG_MODULE_CACHE_PATH="${CLANG_MODULE_CACHE_PATH:-${TMPDIR:-/tmp}/screen-annotation-clang-modules}"
export SWIFT_MODULECACHE_PATH="$CLANG_MODULE_CACHE_PATH"
xcrun clang++ -arch "$arch" -mmacosx-version-min="$target" -std=c++17 -fobjc-arc -O2 -bundle \
  -undefined dynamic_lookup -framework AppKit -framework ApplicationServices -framework CoreGraphics -framework ScreenCaptureKit -framework AVFoundation -framework CoreMedia \
  -framework CoreVideo -framework CoreImage -framework Vision -I"$headers" file-drag.mm live-capture.mm -o file-drag.node

for source in recording-tools hotkey-launcher; do
  out="$source"
  if [ "$source" = hotkey-launcher ]; then out="屏幕批注快捷键"; fi
  xcrun swiftc -swift-version 5 -O -target "${arch}-apple-macosx${target}" -module-cache-path "$CLANG_MODULE_CACHE_PATH" "$source.swift" -o "$out"
done
./屏幕批注快捷键 --self-check
