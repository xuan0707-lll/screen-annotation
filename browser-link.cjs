"use strict";

// One recording, one extension worker, one optional live pause. A pending
// local POST delivers a change immediately, without continuous page polling.
// The wire format contains no URLs, tab IDs, pixels, audio or annotation data.
const http = require("node:http");
const host = "127.0.0.1", port = 47381;
const origin = "chrome-extension://achjbmaleljkfidleeighjillhpmjmii";
const route = "/v1/clock";

function createBrowserLink() {
  let closed = false, revision = 0, lease, client, pending, idle, gap;
  const send = (res, action) => res.end(JSON.stringify([revision,action]));
  function deliver(ending = false) {
    if (!pending) return;
    const res = pending;
    pending = null;
    clearTimeout(idle);
    send(res, ending ? "end" : lease ? "hold" : "release");
    // If the worker disappears between requests don't trust its old receipt.
    if (!ending) gap = setTimeout(disconnect, 2500);
  }
  function clearLease() {
    if (!lease) return;
    clearTimeout(lease.receipt);
    clearTimeout(lease.limit);
    lease.resolve(false);
    lease = null;
    revision++;
  }
  function disconnect() {
    clearLease();
    deliver(true);
    clearTimeout(gap);
    client = null;
  }
  function release(token) {
    if (lease && lease.token === token) {
      clearLease();
      deliver();
    }
  }
  function hold(token) {
    if (!token || !client || closed) return Promise.resolve(false);
    if (lease?.token === token) return lease.result;
    clearLease();
    let resolve;
    const result = new Promise(done => {resolve = done;});
    lease = {token,resolve,result,
      receipt:setTimeout(() => release(token), 950),
      limit:setTimeout(() => release(token), 60000)};
    revision++;
    deliver();
    return result;
  }
  function poll(res, body) {
    const [id, seen, status] = Array.isArray(body) ? body : [];
    if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id) || !Number.isSafeInteger(seen) ||
        !["hello","held","idle","failed","bye"].includes(status)) {
      res.writeHead(400).end();return;
    }
    if (closed || (client && id !== client) || (!client && status !== "hello")) return send(res,"end");
    if (status === "bye") {
      disconnect();
      return send(res,"end");
    }
    if (pending) return send(res,"end");
    client = id;
    clearTimeout(gap);
    pending = res;
    res.once("close", () => {
      if (pending === res) {
        pending = null;
        clearTimeout(idle);
        disconnect();
      }
    });
    // Late acknowledgements after mouse-up or a different mark must never
    // confirm the new mark. Send the current desired state instead.
    if (seen !== revision || status === "hello") return deliver();
    if (lease) {
      if (status !== "held") return release(lease.token);
      clearTimeout(lease.receipt);
      lease.resolve(true);
    }
    idle = setTimeout(deliver, lease ? 2000 : 8000);
  }

  const server = http.createServer({maxHeaderSize:2048},(req,res) => {
    if (closed || req.socket.remoteAddress !== host || req.headers.host !== host + ":" + port ||
        req.headers.origin !== origin || req.url !== route) {
      res.writeHead(403,{Connection:"close"}).end();return;
    }
    res.setHeader("Cache-Control","no-store");
    res.setHeader("Access-Control-Allow-Origin",origin);
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods","POST");
      res.setHeader("Access-Control-Allow-Private-Network","true");
      res.writeHead(204).end();return;
    }
    const size = Number(req.headers["content-length"]);
    if (req.method !== "POST" || !Number.isInteger(size) || size < 1 || size > 128 ||
        !/^text\/plain(?:;|$)/i.test(req.headers["content-type"] ?? "")) {
      res.writeHead(400,{Connection:"close"}).end();return;
    }
    let raw="";
    req.on("data", chunk => {raw+=chunk;});
    req.on("end", () => {
      if (res.destroyed) return;
      let body;
      try { body=JSON.parse(raw); } catch {}
      res.setHeader("Content-Type","application/json");
      poll(res,body);
    });
  });
  function close() {
    if (closed) return;
    closed = true;
    disconnect();
    server.close();
  }
  server.maxConnections = 4;
  server.setTimeout(12000);
  server.on("error",close); // Busy port: normal recording and marking still work.
  server.listen(port,host,() => { if (closed) server.close(); });
  server.unref();
  return {hold,release,close};
}

module.exports={createBrowserLink};
