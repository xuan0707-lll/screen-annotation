"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const pkg = require("../package.json");
const {releaseFiles, checkDownload} = require("../scripts/release-files.cjs");

test("当前发行版的三语下载入口、离线说明和打包文件一致", () => {
  const root = path.resolve(__dirname, "..");
  const guides = releaseFiles(root, pkg);
  for (const file of [...pkg.build.files, ...guides]) {
    assert.ok(fs.statSync(path.join(root, file)).size, "请补齐安装包文件 " + file);
  }
});

const mac = "[Mac](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.0/Screen-Annotation-v0.2.0-mac-arm64.zip)";
const windows = "[Windows](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.3/Screen-Annotation-v0.2.3-win-x64.zip)";
const previous = windows.replaceAll("0.2.3","0.2.2");

test("首次提供 Windows 下载时，只有 Mac 入口的旧首页无法通过", () => {
  assert.throws(() => checkDownload("README.md", mac, "0.2.1", "win-x64"),
    /README\.md.*Screen-Annotation-v0\.2\.1-win-x64\.zip/);
});

test("单独升级 Windows 时保留 Mac 版本和历史记录，拒绝旧下载及旧文件名", () => {
  const check = (file,text) => checkDownload(file, text, "0.2.3", "win-x64");
  const header = mac + " · " + windows;
  check("CHANGELOG.md", header + "\n## v0.2.2\n" + previous);
  check("屏幕批注使用说明.html", "<span>macOS　v0.2.0　·　Windows　v0.2.3</span>");
  assert.throws(() => check("README.de.md", mac + " · " + previous), /README\.de\.md.*v0\.2\.3/);
  assert.throws(() => check("docs/Guide.en.md", header + "\nScreen-Annotation-v0.2.2-win-x64.zip"),
    /Guide\.en\.md.*v0\.2\.3/);
  assert.throws(() => check("屏幕批注使用说明.html", "<span>macOS　v0.2.0　·　Windows　v0.2.2</span>"),
    /屏幕批注使用说明\.html.*v0\.2\.3/);
});
