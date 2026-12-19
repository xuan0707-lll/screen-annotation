"use strict";

// Run prepare-whisper.ps1 on Windows before building the portable x64 ZIP.
// The runtime comes from Electron's verified win32-x64 release.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const assert = require("node:assert/strict");
const pkg = require("../package.json");
const whisper = require("./whisper-lock.json");
const root = path.resolve(__dirname, "..");
const runtime = path.resolve(process.env.ELECTRON_WIN_DIST || path.join(root, "node_modules/electron/dist"));
const title = "Screen-Annotation-v" + pkg.version + "-win-x64";
const exeName = "Screen-Annotation.exe";
const out = path.join(root, "release", title + ".zip");
const appDir = "resources/app/";
const read = file => fs.readFileSync(file, "utf8").trim();

function checkPE(bytes, label) {
  assert.equal(bytes.toString("ascii", 0, 2), "MZ", label + " must be a Windows executable");
  const pe = bytes.readUInt32LE(60);
  assert.equal(bytes.readUInt32LE(pe), 0x4550, label + " has an invalid PE signature");
  assert.equal(bytes.readUInt16LE(pe + 4), 0x8664, label + " must target AMD64");
  assert.equal(bytes.readUInt16LE(pe + 24), 0x20b, label + " must be PE32+");
}

// The original ICNS already contains all the PNG sizes needed by Windows.
// Keep original pixels and alpha, even when building outside macOS.
function iconsFromICNS(source) {
  assert.equal(source.toString("ascii", 0, 4), "icns");
  assert.equal(source.readUInt32BE(4), source.length);
  const icons = new Map();
  for (let i = 8; i < source.length;) {
    const length = source.readUInt32BE(i + 4);
    assert(length >= 8 && i + length <= source.length, "Corrupt ICNS entry");
    const png = source.subarray(i + 8, i + length);
    if (png.length >= 24 && png.readUInt32BE(0) === 0x89504e47) {
      const size = png.readUInt32BE(16);
      if (size === png.readUInt32BE(20) && size <= 256) icons.set(size, png);
    }
    i += length;
  }
  assert(icons.has(32) && icons.has(256), "Missing 32 or 256 pixel icon");
  const header = Buffer.alloc(6 + icons.size * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(icons.size, 4);
  let cursor = 6, offset = header.length;
  for (const [size, png] of icons) {
    header[cursor] = header[cursor + 1] = size % 256;
    header.writeUInt16LE(1, cursor + 4);
    header.writeUInt16LE(32, cursor + 6);
    header.writeUInt32LE(png.length, cursor + 8);
    header.writeUInt32LE(offset, cursor + 12);
    offset += png.length;
    cursor += 16;
  }
  return { png:icons.get(256), ico:Buffer.concat([header, ...icons.values()]) };
}

function makeExecutable(bytes, ico) {
  const { NtExecutable, NtExecutableResource, Data, Resource, Format } = require("resedit");
  checkPE(bytes, "electron.exe");
  // Updating the PE resources produces an unsigned app. Do not carry over
  // a signature or publisher identity from the upstream executable.
  const exe = NtExecutable.from(bytes, { ignoreCert:true });
  const res = NtExecutableResource.from(exe);
  const icons = Data.IconFile.from(ico).icons.map(item => item.data);
  const groups = Resource.IconGroupEntry.fromEntries(res.entries);
  assert(groups.length && icons.length, "Missing Windows icon resources");
  const group = groups[0];
  Resource.IconGroupEntry.replaceIconsForResource(res.entries, group.id, group.lang, icons);
  const versions = Resource.VersionInfo.fromEntries(res.entries);
  assert(versions.length, "Missing Windows version resource");
  for (const version of versions) {
    version.setFileVersion(pkg.version + ".0");
    version.setProductVersion(pkg.version + ".0");
    for (const lang of version.getAllLanguagesForStringValues()) {
      version.setStringValues(lang, {
        CompanyName:"xuan0707-lll", FileDescription:pkg.build.productName,
        ProductName:pkg.build.productName, OriginalFilename:exeName,
        InternalName:"Screen-Annotation", LegalCopyright:"Copyright 2026 xuan0707-lll"
      });
    }
    version.outputToResourceEntries(res.entries);
  }
  // Keep the stock virtual addresses and section sizes intact, including
  // the relocation table immediately after the resource section.
  const id = Format.ImageDirectoryEntry.Resource;
  const section = exe.getSectionByEntry(id);
  const data = res.generateResourceData(section.info.virtualAddress, exe.getFileAlignment(), true);
  assert(data.rawSize <= section.info.virtualSize && data.bin.byteLength === section.data.byteLength);
  exe.setSectionByEntry(id, { info:{ ...section.info }, data:data.bin });
  const result = Buffer.from(exe.generate());
  checkPE(result, exeName);
  return result;
}

function* walk(dir, prefix = "") {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const name = prefix + entry.name;
    assert(!entry.isSymbolicLink(), "Refusing symlink in distribution: " + name);
    if (entry.isDirectory()) yield* walk(path.join(dir, entry.name), name + "/");
    else if (entry.isFile()) yield name;
  }
}

function copyFile(from, to) {
  assert(fs.lstatSync(from).isFile(), "Not a regular file: " + from);
  fs.mkdirSync(path.dirname(to), { recursive:true });
  fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
}

function copyKoffi(dest) {
  // Keep native Node-API modules on disk and install only the Windows x64
  // dependency. No compiler, package manager or build scripts run on start.
  const names = ["koffi", "@koromix/koffi-win32-x64"];
  const version = require("../package-lock.json").packages["node_modules/koffi"].version;
  for (const [index, name] of names.entries()) {
    const from = path.resolve((index ? process.env.KOFFI_WIN_DIR : process.env.KOFFI_DIR)
      || path.join(root, "node_modules", name));
    const to = path.join(dest, "node_modules", name);
    const meta = JSON.parse(read(path.join(from, "package.json")));
    assert.equal(meta.name, name);
    assert.equal(meta.version, version, "Unexpected Koffi version");
    const files = index
      ? ["package.json", "index.js", "win32_x64/koffi.node"]
      : ["package.json", "index.cjs", "src/koffi/index.cjs", "src/koffi/src/static.cjs", "LICENSE.txt",
         "vendor/node-addon-api/LICENSE.md", "vendor/node-api-headers/LICENSE"];
    for (const file of files) copyFile(path.join(from, file), path.join(to, file));
    if (index) {
      checkPE(fs.readFileSync(path.join(to, "win32_x64/koffi.node")), "koffi.node");
    } else {
      copyFile(path.join(to, "LICENSE.txt"), path.join(dest, "../../LICENSE.koffi.txt"));
    }
    assert.equal(require.resolve(to), fs.realpathSync(path.join(to, meta.main)));
  }
}

function copyWhisper(folder) {
  const source = path.join(root, "release/whisper");
  const dest = path.join(folder, "resources/whisper");
  assert(fs.existsSync(source), "Run pwsh -File scripts/prepare-whisper.ps1 on Windows first");
  for (const name of ["whisper-cli.exe", "whisper-cli-avx2.exe"]) {
    copyFile(path.join(source, name), path.join(dest, name));
    const bytes = fs.readFileSync(path.join(dest, name));
    checkPE(bytes, name);
    // A build runner with Visual Studio installed can mask missing runtime DLLs.
    assert(!/(?:MSVCP140|VCRUNTIME140|VCOMP140|ggml|whisper)[\w-]*\.dll\0/i.test(bytes.toString("latin1")),
      name + " is not self-contained");
  }
  copyFile(path.join(source, whisper.model.name), path.join(dest, whisper.model.name));
  copyFile(path.join(__dirname, "whisper.LICENSE.txt"), path.join(dest, "LICENSE.txt"));
  copyFile(path.join(__dirname, "whisper-lock.json"), path.join(dest, "whisper-lock.json"));
}

function stage(folder) {
  assert.equal(read(path.join(runtime, "version")).replace(/^v/, ""), pkg.devDependencies.electron,
    "ELECTRON_WIN_DIST must match the pinned Electron version");
  const copy = (dir, from, to = from) => copyFile(path.join(dir, from), path.join(folder, to));
  for (const file of ["chrome_100_percent.pak","chrome_200_percent.pak","d3dcompiler_47.dll",
    "ffmpeg.dll","icudtl.dat","snapshot_blob.bin","dxcompiler.dll","dxil.dll","resources.pak","v8_context_snapshot.bin",
    "vk_swiftshader.dll","vk_swiftshader_icd.json","vulkan-1.dll","LICENSES.chromium.html","version"]) copy(runtime,file);
  for (const file of ["libEGL.dll", "libGLESv2.dll", "chrome_crashpad_handler.exe"]) {
    if (fs.existsSync(path.join(runtime, file))) copy(runtime,file);
  }
  for (const lang of fs.readdirSync(path.join(runtime, "locales"))) {
    if (/^[a-z0-9-]+\.pak$/i.test(lang)) copy(runtime, "locales/" + lang);
  }
  for (const lang of ["zh-CN", "en-US", "de"]) assert(fs.existsSync(path.join(folder, "locales", lang + ".pak")));
  copy(runtime, "LICENSE", "LICENSE.electron.txt");
  const { png, ico } = iconsFromICNS(fs.readFileSync(path.join(root, "icons/Annotation.icns")));
  fs.writeFileSync(path.join(folder, exeName), makeExecutable(fs.readFileSync(path.join(runtime, "electron.exe")), ico));

  const app = path.join(folder, appDir);
  for (const file of [...pkg.build.files.filter(f => !f.includes("*")), "icons/TrayTemplate.png", "icons/TrayTemplate@2x.png"]) {
    assert(/^[\w@.-]+\.(?:[cm]?js|html|css)$|^icons\/[\w@.-]+\.png$/.test(file), "Unexpected app path: " + file);
    if(file!=="icons/Annotation.png") copy(root, file, appDir + file);
  }
  fs.writeFileSync(path.join(app, "icons/Annotation.png"), png);
  const { name, version, main, license } = pkg;
  fs.writeFileSync(path.join(app, "package.json"), JSON.stringify({ name, productName:pkg.build.productName, version, main, license }));
  for (const file of [main, "preload.cjs", "index.html", "windows-input.cjs", "windows-media.js",
    "windows-recording.cjs", "windows-editor.js"]) assert(fs.statSync(path.join(app, file)).size > 0, "Missing " + file);
  copyKoffi(app);
  copyWhisper(folder);
  for (const file of ["LICENSE", "README.md", "README.en.md", "README.de.md", "CHANGELOG.md", "CHANGELOG.en.md",
    "CHANGELOG.de.md", "屏幕批注使用说明.html", "docs/使用说明.md", "docs/Guide.en.md", "docs/Anleitung.de.md",
    ...["主工具条","长图采集中","录屏准备","录制中","托盘","设置","录屏讲解预览","批量截图托盘","批量截图预览","长截屏实例"].map(f=>"docs/"+f+".png")]) copy(root, file);
}

async function digest(input) {
  const hash = crypto.createHash("sha256");
  for await (const bytes of input) hash.update(bytes);
  return hash.digest("hex");
}

async function zipAndVerify(folder, target) {
  const yazl = require("yazl"), unzipper = require("unzipper");
  const sums = new Map();
  const record = async file => sums.set(file, await digest(fs.createReadStream(path.join(folder, file))));
  for (const file of [...walk(folder)].sort()) await record(file);
  assert.equal(sums.get("resources/whisper/" + whisper.model.name), whisper.model.sha256, "Unexpected Whisper model");
  const guide = read(path.join(folder, "屏幕批注使用说明.html"));
  for (const [, src] of guide.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)) {
    assert(sums.has(src), "Missing offline guide image: " + src);
  }
  const manifest = [...sums].map(([file, hash]) => hash + "  " + file + "\n").join("");
  fs.writeFileSync(path.join(folder, "SHA256SUMS.txt"), manifest, { flag:"wx" });
  await record("SHA256SUMS.txt");
  const zip = new yazl.ZipFile();
  zip.on("error", err => zip.outputStream.destroy(err));
  const writing = pipeline(zip.outputStream, fs.createWriteStream(target, { flags:"wx" }));
  for (const file of sums.keys()) zip.addFile(path.join(folder, file), title + "/" + file);
  zip.end();
  await writing;
  const archive = await unzipper.Open.file(target);
  for (const entry of archive.files) {
    assert(entry.path.startsWith(title + "/"), "Unexpected ZIP root");
    const file = entry.path.slice(title.length + 1);
    assert(sums.has(file), "Unexpected or repeated ZIP path: " + file);
    assert.equal(await digest(entry.stream()), sums.get(file), "ZIP content mismatch: " + file);
    sums.delete(file);
  }
  assert.equal(sums.size, 0, "ZIP is incomplete");
  return digest(fs.createReadStream(target));
}

async function build() {
  assert(/^\d+\.\d+\.\d+$/.test(pkg.version), "Expected a release version");
  assert(!fs.existsSync(out), "ZIP already exists: " + out);
  fs.mkdirSync(path.dirname(out), { recursive:true });
  const tmp = fs.mkdtempSync(path.join(path.dirname(out), ".win-"));
  try {
    const folder = path.join(tmp, "app"), archive = path.join(tmp, "build.zip");
    stage(folder);
    const hash = await zipAndVerify(folder, archive);
    fs.copyFileSync(archive, out, fs.constants.COPYFILE_EXCL);
    assert.equal(await digest(fs.createReadStream(out)), hash);
    console.log(out, hash);
  } finally {
    fs.rmSync(tmp, { recursive:true, force:true, maxRetries:3 });
  }
}

if (require.main === module) build().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { checkPE, iconsFromICNS, makeExecutable, zipAndVerify, stage };
