"use strict";

// Windows x64. The editor owns the pointer for the entire stroke. Only a
// completed click or a wheel event gets posted to the window under that point.
// No global mouse hooks, cursor moves or simulated drags.
const GW_HWNDNEXT = 2, GWL_EXSTYLE = -20, WS_EX_TRANSPARENT = 0x20;
const WM_MOUSEWHEEL = 0x020a, WM_MOUSEHWHEEL = 0x020e;
const WM_LBUTTONDOWN = 0x0201, WM_LBUTTONUP = 0x0202, MK_LBUTTON = 1;
const DWMWA_CLOAKED = 14, VK_SPACE = 0x20, VK_LMENU = 0xa4;

function win32() {
  if (process.platform !== "win32" || process.arch !== "x64") {
    throw new Error("滚动与点击转发需要 Windows x64。");
  }
  const koffi = require("koffi");
  const user = koffi.load("user32.dll"), dwm = koffi.load("dwmapi.dll");
  const h = "uintptr_t", i = "int32_t", u = "uint32_t", p = "void *";
  return {
    next: user.func("GetWindow", h, [h, u]),
    visible: user.func("IsWindowVisible", i, [h]),
    enabled: user.func("IsWindowEnabled", i, [h]),
    minimized: user.func("IsIconic", i, [h]),
    style: user.func("GetWindowLongW", i, [h, i]),
    bounds: user.func("GetWindowRect", i, [h, p]),
    clientBounds: user.func("GetClientRect", i, [h, p]),
    toClient: user.func("ScreenToClient", i, [h, p]),
    // Win64 passes POINT by value in a single 64-bit register.
    child: user.func("ChildWindowFromPointEx", h, [h, "uint64_t", u]),
    attribute: dwm.func("DwmGetWindowAttribute", i, [h, u, p, u]),
    post: user.func("PostMessageW", i, [h, u, h, "intptr_t"]),
    key: user.func("GetAsyncKeyState", "int16_t", [i])
  };
}

const inside = (r, x, y) => x >= r.readInt32LE(0) && x < r.readInt32LE(8) &&
  y >= r.readInt32LE(4) && y < r.readInt32LE(12);
const fitsWord = n => Number.isInteger(n) && n >= -32768 && n <= 32767;
const pack = (x, y) => ((x & 65535) | (y << 16)) >>> 0;

// Hit test against the real Z order without ever disabling the transparent
// editor. A disabled window or a non-client area (e.g. title bar) blocks
// delivery: do not accidentally activate a different app behind it.
function targetAt(api, overlay, x, y) {
  const bounds = Buffer.alloc(16), point = Buffer.alloc(8), cloak = Buffer.alloc(4);
  if (!api.visible(overlay) || !api.bounds(overlay, bounds) || !inside(bounds, x, y)) return null;
  let hwnd = overlay;
  for (let i = 0; i < 256; i++) {
    hwnd = api.next(hwnd, GW_HWNDNEXT);
    if (!hwnd || hwnd === overlay) return null;
    if (!api.visible(hwnd) || api.minimized(hwnd) || !api.bounds(hwnd, bounds) || !inside(bounds, x, y)) continue;
    if ((api.style(hwnd, GWL_EXSTYLE) & WS_EX_TRANSPARENT) !== 0) continue;
    if (api.attribute(hwnd, DWMWA_CLOAKED, cloak, 4) === 0 && cloak.readUInt32LE(0)) continue;
    for (let depth = 0; depth < 24; depth++) {
      point.writeInt32LE(x, 0);
      point.writeInt32LE(y, 4);
      if (!api.enabled(hwnd) || !api.toClient(hwnd, point) || !api.clientBounds(hwnd, bounds)) return null;
      const cx = point.readInt32LE(0), cy = point.readInt32LE(4);
      if (!inside(bounds, cx, cy)) return null;
      // Skip invisible and transparent children. Preserve disabled children
      // as a stop condition rather than forwarding a click to their parent.
      const child = api.child(hwnd, point.readBigUInt64LE(0), 1 | 4);
      if (!child) return null;
      if (child === hwnd) return {hwnd, cx, cy};
      hwnd = child;
    }
    return null;
  }
  return null;
}

function createWindowsInput({screen}, api = win32()) {
  function resolve(handle, x, y) {
    if (!Buffer.isBuffer(handle) || handle.length !== 8 || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const hwnd = Number(handle.readBigUInt64LE(0));
    if (!hwnd || !Number.isSafeInteger(hwnd)) return null;
    const pt = screen.dipToScreenPoint({x: Math.round(x), y: Math.round(y)});
    if (!fitsWord(pt.x) || !fitsWord(pt.y)) return null;
    const target = targetAt(api, hwnd, pt.x, pt.y);
    return target && {...target, x: pt.x, y: pt.y};
  }

  return {
    hasScrollAccess: () => true,
    // Queried only while the user explicitly holds Space or left Alt to interact directly.
    isSpaceDown: () => !!(api.key(VK_SPACE) & 0x8000),
    isLeftAltDown: () => !!(api.key(VK_LMENU) & 0x8000),
    forwardClick(handle, x, y) {
      const cursor = screen.getCursorScreenPoint();
      if (Math.hypot(cursor.x - x, cursor.y - y) > 12) return false;
      const hit = resolve(handle, x, y);
      if (!hit || !fitsWord(hit.cx) || !fitsWord(hit.cy)) return false;
      const point = pack(hit.cx, hit.cy);
      if (!api.post(hit.hwnd, WM_LBUTTONDOWN, MK_LBUTTON, point)) return false;
      return !!api.post(hit.hwnd, WM_LBUTTONUP, 0, point);
    },
    forwardScroll(handle, x, y, dy, dx) {
      if (!fitsWord(dy) || !fitsWord(dx) || (!dy && !dx)) return false;
      const hit = resolve(handle, x, y);
      if (!hit) return false;
      // Wheel messages use screen coordinates, unlike a client-area click.
      const point = pack(hit.x, hit.y);
      const vertical = dy && api.post(hit.hwnd, WM_MOUSEWHEEL, pack(0, dy), point);
      const horizontal = dx && api.post(hit.hwnd, WM_MOUSEHWHEEL, pack(0, -dx), point);
      return !!(vertical || horizontal);
    }
  };
}

module.exports = {createWindowsInput};
