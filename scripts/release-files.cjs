"use strict";
const fs = require("node:fs");
const path = require("node:path");
const {releaseAsset} = require("../updates.cjs");

const documents = [
  "README.md", "README.en.md", "README.de.md",
  "CHANGELOG.md", "CHANGELOG.en.md", "CHANGELOG.de.md",
  "docs/使用说明.md", "docs/Guide.en.md", "docs/Anleitung.de.md",
  "屏幕批注使用说明.html"
];
const platforms = new Map([["mac-arm64","macOS"], ["win-x64","Windows"]]);

function checkDownload(file, text, version, target) {
  const platform = platforms.get(target);
  const {name, url} = releaseAsset(version, target);
  const header = text.split(/^## /m, 1)[0];
  const current = file.startsWith("CHANGELOG") ? header : text;
  if (file.endsWith(".html")) {
    const shown = header.match(new RegExp(platform + "\\s+v([0-9.]+)"))?.[1];
    if (shown !== version) throw Error(file + " 顶部应标出 " + platform + " v" + version);
  } else if (!header.includes("](" + url + ")")) {
    throw Error(file + " 顶部的 " + platform + " 下载链接应为 " + url);
  }
  for (const [link] of current.matchAll(/https?:\/\/[^\s"'<>()]+\/releases\/download\/[^\s"'<>()]+?\.zip/g)) {
    if (link.endsWith("-" + target + ".zip") && link !== url) {
      throw Error(file + " 请将 " + link + " 改为 " + url);
    }
  }
  for (const [zip] of current.matchAll(/Screen-Annotation-v[\d.]+-[\w-]+\.zip/g)) {
    if (zip.endsWith("-" + target + ".zip") && zip !== name) {
      throw Error(file + " 请将 " + zip + " 改为 " + name);
    }
  }
}

function releaseFiles(root, pkg) {
  const {version, releaseTargets} = pkg;
  if (!/^\d+\.\d+\.\d+$/.test(version) || !Array.isArray(releaseTargets) ||
      !releaseTargets.length || !releaseTargets.every(t => platforms.has(t))) {
    throw Error("请核对 package.json 的 version 和 releaseTargets，可选平台为 mac-arm64 和 win-x64");
  }
  const files = new Set(["LICENSE", ...documents]);
  for (const file of documents) {
    const text = fs.readFileSync(path.join(root, file), "utf8");
    for (const target of releaseTargets) checkDownload(file, text, version, target);
    for (const [,src] of text.matchAll(/(?:\b(?:src|href)=["']|\]\()([^"'()]+?\.png)["')]/gi)) {
      const image = file.startsWith("docs/") ? "docs/" + src : src;
      if (!/^docs\/[\p{L}\p{N}._-]+\.png$/u.test(image) ||
          !fs.lstatSync(path.join(root, image), {throwIfNoEntry:false})?.isFile()) {
        throw Error(file + " 请将 " + src + " 指向 docs 里的本地 PNG 图片");
      }
      files.add(image);
    }
  }
  return [...files];
}

function packagePlan(root, pkg, target) {
  const files = releaseFiles(root, pkg);
  if (!pkg.releaseTargets.includes(target)) throw Error("请核对 package.json 中的 releaseTargets，未包含 " + target);
  const {name} = releaseAsset(pkg.version, target);
  return {name, title:path.basename(name,".zip"), files};
}

if (require.main === module) {
  packagePlan(path.resolve(__dirname, ".."), require("../package.json"), process.argv[2]);
}
module.exports = {packagePlan, releaseFiles, checkDownload};
