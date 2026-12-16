// Playwright なしで本機の Chrome をヘッドレスで動かす最小の DevTools Protocol 客户端（Node 22+ の WebSocket を使う）。
// 一時プロファイルを使い、ユーザーの Chrome 設定には触れない。
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CHROME = process.env.CHROME || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export async function launch({ width = 1280, height = 720, extraArgs = [] } = {}) {
  const profile = fs.mkdtempSync(path.join(process.env.TQ_TMP || os.tmpdir(), "tq-cdp-"));
  const proc = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--allow-file-access-from-files",
    "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--hide-scrollbars", "--mute-audio",
    `--window-size=${width},${height}`, ...extraArgs, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = ""; proc.stderr.on("data", (d) => { stderr += d; });
  const portFile = path.join(profile, "DevToolsActivePort");
  // Chrome creates this file before the two lines are necessarily readable.
  // Wait for the entire port + browser UUID, not merely the directory entry.
  let ws;
  try {
    for (let i = 0; i < 200; i++) {
      const lines = fs.existsSync(portFile) ? fs.readFileSync(portFile, "utf8").trim() : "";
      if (/^\d+\r?\n\/devtools\/browser\/[0-9a-f-]{36}$/i.test(lines)) {
        const [port, wsPath] = lines.split(/\r?\n/);
        ws = new WebSocket('ws://127.0.0.1:' + port + wsPath);
        break;
      }
      if (proc.exitCode != null) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    if (!ws) throw new Error("Incomplete DevToolsActivePort: " + stderr.slice(0, 400));
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = e => rej(e.error || e); });
  } catch (e) {
    if (proc.exitCode == null) proc.kill();
    proc.stderr.destroy();
    throw e;
  }
  let id = 0; const waiting = new Map(), listeners = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiting.has(msg.id)) { const w = waiting.get(msg.id); waiting.delete(msg.id); msg.error ? w.rej(new Error(JSON.stringify(msg.error))) : w.res(msg.result); }
    else listeners.forEach((fn) => fn(msg));
  };
  const send = (method, params = {}, sessionId) => new Promise((res, rej) => { const i = ++id; waiting.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  return {
    async newPage(url) {
      const { targetId } = await send("Target.createTarget", { url: "about:blank" });
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const s = (m, p) => send(m, p, sessionId).catch(e=>{throw new Error(m+': '+e.message);});
      const errors = [], console_ = [];
      listeners.push((msg) => {
        if (msg.sessionId !== sessionId) return;
        if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
        if (msg.method === "Runtime.consoleAPICalled") console_.push({ type: msg.params.type, text: msg.params.args.map((a) => a.value ?? a.description).join(" ") });
        if (msg.method === "Log.entryAdded" && msg.params.entry.level === "error") errors.push("log: " + msg.params.entry.text + " " + (msg.params.entry.url || ""));
      });
      await s("Runtime.enable"); await s("Page.enable"); await s("Log.enable");
      await s("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await s("Page.navigate", { url });
      let fontDomainsEnabled=false;
      return {
        errors, console: console_,
        dispatch: (method, params = {}) => s(method, params),
        async key(key,code,virtualKeyCode) {
          const text=key==='Enter'?'\r':key===' '?' ':undefined;
          await s('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:virtualKeyCode,...(text?{text,unmodifiedText:text}:{})});
          await s('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:virtualKeyCode});
        },
        async click(x,y) {
          await s('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
          await s('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});
        },
        async reducedMotion(value=true) {
          await s('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:value?'reduce':'no-preference'}]});
        },
        async eval(expr) {
          const r = await s("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
          if (r.exceptionDetails) throw new Error("page: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
          return r.result.value;
        },
        async platformFonts(selector) {
          if(!fontDomainsEnabled){await s('DOM.enable');await s('CSS.enable');fontDomainsEnabled=true;}
          const {root}=await s('DOM.getDocument',{depth:-1,pierce:true});
          const {nodeId}=await s('DOM.querySelector',{nodeId:root.nodeId,selector});
          if(!nodeId)throw new Error('Font probe selector is absent: '+selector);
          return (await s('CSS.getPlatformFontsForNode',{nodeId})).fonts;
        },
        async waitFor(expr, ms = 20000) {
          const t0 = Date.now();
          while (Date.now() - t0 < ms) { if (await this.eval(`!!(${expr})`)) return true; await new Promise((r) => setTimeout(r, 50)); }
          throw new Error("待機タイムアウト: " + expr);
        },
        async screenshot(file, clip) {
          const r = await s("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
          const buf = Buffer.from(r.data, "base64"); if (file) fs.writeFileSync(file, buf); return buf;
        },
      };
    },
    async close() {
      const exited = new Promise((r) => { if (proc.exitCode != null) r(); else proc.once("exit", r); });
      try { await send("Browser.close"); } catch { /* 終了済み */ }
      await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))]); proc.kill();
      ws.close();
      // Chrome helpers may inherit stderr after the headless browser exits.
      proc.stderr.destroy();
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    },
  };
}
