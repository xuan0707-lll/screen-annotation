"use strict";

// Windows x64. The editor owns the pointer for the entire stroke. Only a
// completed click or a wheel event is sent to the window under that point.
// No global mouse hooks, cursor moves or simulated drags.
const GW_HWNDNEXT = 2, GWL_EXSTYLE = -20, WS_EX_TRANSPARENT = 0x20;
const WS_EX_LAYERED = 0x80000, GA_ROOT = 2, VK_LBUTTON = 1, VK_RBUTTON = 2;
const SMTO_BLOCK = 1, SMTO_ABORTIFHUNG = 2, SMTO_ERRORONEXIT = 0x20;
const WHEEL_FLAGS = SMTO_BLOCK | SMTO_ABORTIFHUNG | SMTO_ERRORONEXIT;
const WHEEL_BUDGET_MS = 8;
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
    setStyle: user.func("SetWindowLongW", i, [h, i, i]),
    at: user.func("WindowFromPoint", h, ["uint64_t"]),
    ancestor: user.func("GetAncestor", h, [h, u]),
    className: user.func("GetClassNameW", i, [h, p, i]),
    send: user.func("SendMessageTimeoutW", "intptr_t", [h, u, h, "intptr_t", u, u, p]),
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

// Resolve the destination before touching the editor's hit test.
// A disabled window or a non-client area (e.g. title bar) blocks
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
    const root = hwnd;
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
      if (child === hwnd) return {hwnd, root, overlay, cx, cy};
      hwnd = child;
    }
    return null;
  }
  return null;
}

function createWindowsInput({screen}, api = win32()) {
  let sending = false, stalled = 0, retryAfter = 0;
  const buttonsDown = () => !!((api.key(VK_LBUTTON) | api.key(VK_RBUTTON)) & 0x8000);
  function chromium(hwnd) {
    const name = Buffer.alloc(128);
    const length = api.className(hwnd, name, name.length / 2);
    return /^(Chrome_|Chromium_|CefBrowserWindow)/.test(name.toString("utf16le",0,length*2));
  }

  function sendChromiumWheel(hit, point, dy, dx) {
    // Chromium's ui::RerouteMouseWheel rechecks WindowFromPoint *inside*
    // WM_MOUSEWHEEL. A posted message sees the editor, so gets suppressed or
    // reflected back. Exclude just our own HWND for the synchronous dispatch.
    // No timer-based passthrough: the next button-down belongs to the editor.
    const {overlay, root, hwnd, x, y} = hit;
    if (stalled === root && performance.now() < retryAfter) return false;
    const previous = api.style(overlay,GWL_EXSTYLE);
    if (previous & WS_EX_TRANSPARENT) return false;
    const position = BigInt(x >>> 0) | (BigInt(y >>> 0) << 32n);
    const expires = performance.now() + WHEEL_BUDGET_MS;
    function dispatch(message,delta) {
      const under = api.at(position);
      if (!under || under === overlay || api.ancestor(under,GA_ROOT) !== root ||
          api.ancestor(hwnd,GA_ROOT) !== root || !api.enabled(under) || buttonsDown()) return false;
      const left = Math.ceil(expires - performance.now());
      if (left <= 0) return false;
      if (api.send(hwnd,message,pack(0,delta),point,WHEEL_FLAGS,left,null)) return true;
      // A timeout can still mean the target processed this wheel. Never send
      // it again. Avoid stalling a whole trackpad burst on an unresponsive app.
      stalled = root;
      retryAfter = performance.now()+200;
      return false;
    }
    sending = true;
    try {
      api.setStyle(overlay,GWL_EXSTYLE,previous | WS_EX_TRANSPARENT | WS_EX_LAYERED);
      if (dy && !dispatch(WM_MOUSEWHEEL,dy)) return false;
      return !dx || dispatch(WM_MOUSEHWHEEL,-dx);
    } finally {
      try { api.setStyle(overlay,GWL_EXSTYLE,previous); }
      finally { sending = false; }
    }
  }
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
      if (sending || !fitsWord(dy) || !fitsWord(dx) || (!dy && !dx) || buttonsDown()) return false;
      const hit = resolve(handle, x, y);
      if (!hit) return false;
      // Wheel messages use screen coordinates, unlike a client-area click.
      const point = pack(hit.x, hit.y);
      if (chromium(hit.root) || (hit.root !== hit.hwnd && chromium(hit.hwnd))) {
        return sendChromiumWheel(hit,point,dy,dx);
      }
      const vertical = dy && api.post(hit.hwnd, WM_MOUSEWHEEL, pack(0, dy), point);
      const horizontal = dx && api.post(hit.hwnd, WM_MOUSEHWHEEL, pack(0, -dx), point);
      return !!(vertical || horizontal);
    }
  };
}

module.exports = {createWindowsInput};
