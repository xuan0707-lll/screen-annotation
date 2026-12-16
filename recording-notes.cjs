const fs = require("node:fs/promises");
const path = require("node:path");
const {createHash} = require("node:crypto");

const companions = file => [".mp4",".webm"].includes(path.extname(file)) ? [file + ".md", file + ".json"] : [];
const time = value => Math.max(0, Math.min(86400, Number.isFinite(Number(value)) ? Number(value) : 0));
const jpeg = "data:image/jpeg;base64,";
function validJPEG(value, limit) {
  if (typeof value !== "string" || value.length > limit || !value.startsWith(jpeg + "/9j/")) return false;
  const data = value.slice(jpeg.length);
  if (data.length < 8 || data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
  // Check the JPEG end marker without decoding each full screen on every edit.
  const tail = Buffer.from(data.slice(-8), "base64");
  return tail.at(-2) === 0xff && tail.at(-1) === 0xd9;
}

function cleanImages(images, start) {
  const clean = [];
  for (const image of Array.isArray(images) ? images : []) {
    if (!validJPEG(image?.full, 12 * 1024 * 1024)) continue;
    const thumb = validJPEG(image.thumb, 768 * 1024) ? image.thumb : "";
    clean.push({thumb,full:image.full,time:time(image.time ?? start)});
  }
  return clean;
}
const position = event => {
  if (![event.x, event.y].every(Number.isFinite)) return "";
  const percent = value => Math.round(Math.min(1, Math.max(0, value)) * 100) + "%";
  const rect = event.width > 0 && event.height > 0
    ? `，宽 ${percent(event.width)}，高 ${percent(event.height)}` : "";
  return `距左 ${percent(event.x)}，距顶 ${percent(event.y)}${rect}`;
};
const cleanRows = rows => (Array.isArray(rows) ? rows : []).map(row => {
  const start = time(row?.start), end=Math.max(start,time(row?.end));
  let label=String(row?.label ?? "");
  if(end>start && /^(片段 \d+|标记片段) · 终点待补$/.test(label))label=label.replace(/ · 终点待补$/,"");
  return {start,end,text:String(row?.text??""),label,unmatched:Boolean(row?.unmatched),
    images:cleanImages(row?.images,start)};
});
const clock = value => {
  const seconds = Math.round(value * 1000) / 1000;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, "0")}`;
};

function createNotes(events, duration) {
  const recorded = (Array.isArray(events) ? events : []).filter(event => event && typeof event === "object");
  if (Number.isFinite(duration) && duration >= 0) {
    const end = time(duration);
    const marks = recorded.filter(event => event.kind === "mark" && Number.isFinite(event.time) &&
      event.time >= 0 && event.time <= end).sort((a,b) => a.time - b.time);
    const rows = marks.map((event, i) => ({
      start:event.time, end:marks[i+1]?.time ?? end, label:`标记 ${i+1}`, text:"", unmatched:false,
      images:cleanImages([event.image],event.time)
    }));
    return {duration:end,rows,message:""};
  }
  // Legacy recordings used point marks alongside optional manual ranges.
  const ranges = recorded.filter(event => event.kind === "range");
  const rows = [...ranges.map(event => ({
    start:event.start, end:event.end ?? event.start, text:"",
    label:(Number.isInteger(event.number) && event.number > 0 ? `片段 ${event.number}` : "标记片段") +
      (event.end === undefined ? " · 终点待补" : "")
  })), ...recorded.filter(event => event.kind === "mark").map(event => ({
    start:event.time, end:event.time, images:[event.image], text:"", label:[event.colorName,event.label || ({box:"框选",ellipse:"圈选",arrow:"箭头",line:"画笔",text:"文字",pin:"画面标记"}[event.shape]) || "画面批注", position(event)].filter(Boolean).join(" · ")
  }))];
  return {rows:cleanRows(rows).sort((a, b) => a.start - b.start), message:""};
}

function joinSpeech(before, after) {
  // The recognizer can finalize individual characters. Preserve Chinese words
  // and punctuation while keeping ordinary spaces between Latin words.
  after=after.replace(/\s+([，。！？、：；])/gu,"$1");
  if (!before) return after;
  const space = /[a-z0-9][.,!?;:]?$/i.test(before) && /^[a-z0-9]/i.test(after);
  return before + (space ? " " : "") + after;
}

function attachSpeech(notes, lines) {
  const words = cleanRows(lines).filter(row => row.text).sort((a, b) => a.start - b.start);
  if (Number.isFinite(notes.duration)) {
    // Each timestamped word belongs to the most recent mark at its onset.
    // A pause, a sentence break or an overlapping recognizer range cannot
    // move it into another requirement. Keep unmarked speech separately.
    const rows = notes.rows.filter(row => !row.unmatched).map(row => ({...row}));
    const intro = {start:0,end:rows[0]?.start ?? notes.duration,text:"",unmatched:true,
      label:rows.length ? "开场说明" : "录屏口述",images:[]};
    let index = -1;
    for (const word of words) {
      while (index + 1 < rows.length && rows[index+1].start <= word.start) index++;
      const target = rows[index] ?? intro;
      target.text = joinSpeech(target.text, word.text);
    }
    if (intro.text) rows.push(intro);
    return rows;
  }
  const unmatched = [];
  let preceding;
  for (const line of words) {
    const midpoint = (line.start + line.end) / 2;
    const explicit = notes.rows.filter(row => row.end > row.start && line.end > row.start && line.start < row.end)
      .sort((a, b) => (a.end - a.start) - (b.end - b.start))[0];
    const marker = notes.rows.filter(row => row.start === row.end && row.start <= midpoint && midpoint - row.start <= 10)
      .sort((a, b) => b.start - a.start)[0];
    const nearby = notes.rows.find(row=>row.start===row.end && row.start>=midpoint && row.start-midpoint<.65);
    const target = explicit ?? (nearby && (!marker || nearby.start-midpoint<midpoint-marker.start) ? nearby : marker);
    if (target) {
      target.text = joinSpeech(target.text, line.text);
      preceding = undefined;
    }
    else if (preceding && line.start - preceding.end <= 0.8) {
      preceding.text = joinSpeech(preceding.text, line.text);
      preceding.end = Math.max(preceding.end, line.end);
    } else {
      preceding = {...line, unmatched:true};
      unmatched.push(preceding);
    }
  }
  return [...notes.rows, ...unmatched];
}

// Derive names from the trusted video basename, never from a label or a path
// supplied by the renderer. The links and the exported bytes share one index.
function exportRows(rows, file) {
  if (!file) return cleanRows(rows).map(row => ({...row,images:[]}));
  const name = path.basename(file,path.extname(file));
  const stem = /^[\p{L}\p{N}_-]{1,60}$/u.test(name) ? name :
    "录屏-" + createHash("sha256").update(name).digest("hex").slice(0,16);
  let number = 0;
  return cleanRows(rows).map(row => {
    if (row.images.length || /^标记 \d+$/.test(row.label)) number++;
    const images = row.images.map((image,i) => ({...image,
      name:`${stem}-标记${number}${row.images.length > 1 ? "-" + (i+1) : ""}.jpg`
    }));
    return {...row,images};
  });
}

function imageFiles(file,rows) {
  return exportRows(rows,file).flatMap(row => row.images.map(image => ({
    name:image.name, data:Buffer.from(image.full.slice(jpeg.length),"base64")
  })));
}

function markdown(rows,file) {
  rows=exportRows(rows,file);
  const section = values => values.map(row => {
    const snapshots = row.images.map(image =>
      `![标记画面 ${clock(image.time)}](${image.name})\n\n`).join("");
    return `### ${clock(row.start)}${row.end > row.start ? " – " + clock(row.end) : ""}${row.label ? " · " + row.label : ""}\n\n${snapshots}${row.text}\n`;
  }).join("\n");
  const introduction = row => row.unmatched && ["开场说明","录屏口述"].includes(row.label);
  const extra = rows.filter(row => row.unmatched && !introduction(row));
  return "# 录屏说明\n\n" + section([...rows.filter(introduction), ...rows.filter(row => !row.unmatched)]) +
    (extra.length ? "\n## 未关联口述\n\n" + section(extra) : "");
}

async function readNotes(file) {
  return JSON.parse(await fs.readFile(file + ".json", "utf8").catch(error => {
    if (error.code === "ENOENT") return '{"rows":[],"message":""}';
    throw error;
  }));
}

async function writeNotes(file, notes) {
  const snapshot={...notes,rows:cleanRows(notes.rows)};
  const prev=pendingWrites.get(file) ?? Promise.resolve();
  const job=prev.catch(()=>{}).then(()=>storeSnapshot(file,snapshot));
  pendingWrites.set(file,job);
  try{return await job;}finally{if(pendingWrites.get(file)===job)pendingWrites.delete(file);}
}
const pendingWrites=new Map();
// Only this recording's managed pictures travel with a saved/deleted video.
// Never follow paths or URLs from Markdown or from the renderer.
function pictures(file, rows) {
  return exportRows(rows,file).flatMap(row=>row.images.map(image=>path.join(path.dirname(file),image.name)));
}
async function storeSnapshot(file,notes) {
  const old=await readNotes(file).catch(()=>null);
  const prior=new Set(pictures(file,old?.rows));
  const known=new Map(exportRows(old?.rows,file).flatMap(r=>r.images.map(i=>[i.name,i.full])));
  for (const image of exportRows(notes.rows,file).flatMap(r=>r.images)){
    const dest=path.join(path.dirname(file),image.name);
    prior.delete(dest);
    if (known.get(image.name)===image.full && await fs.stat(dest).then(s=>s.isFile(),()=>false)) continue;
    const tmp=dest+".tmp";
    try{
      await fs.writeFile(tmp,Buffer.from(image.full.slice(jpeg.length),"base64"),{mode:0o600});
      await fs.rename(tmp,dest);
    }finally{await fs.rm(tmp,{force:true})}
  }
  const [description, data] = companions(file);
  for (const [destination, contents] of [[description, markdown(notes.rows,file)], [data, JSON.stringify(notes)]]) {
    const staged = destination + ".tmp";
    try {
      await fs.writeFile(staged, contents, {mode:0o600});
      await fs.rename(staged, destination);
    } finally { await fs.rm(staged, {force:true}); }
  }
  for(const filename of prior) await fs.rm(filename,{force:true});
  return notes;
}

module.exports = {pictures, attachSpeech, cleanRows, companions, createNotes, imageFiles, markdown, readNotes, writeNotes};
