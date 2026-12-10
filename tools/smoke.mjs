// End-to-end smoke of the real game loop in Chrome: loads the page with no ?shot so the frame loop
// runs, drives keys (arrows, tools, space, E, S, L, M, B, Q/R) and reports any exception the page
// raised plus the farm's numbers the HUD reads. usage: node tools/smoke.mjs http://localhost:8081/
import { spawn } from 'node:child_process';

const base = process.argv[2] ?? 'http://localhost:8081/';
const port = 9341;
const chrome = spawn('/home/ubuntu/.hermes/tools/chromium-1254/chrome-linux64/chrome', [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, '--user-data-dir=/tmp/mfsmoke-profile',
  '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore' });

async function json(path) {
  for (let i = 0; i < 100; i += 1) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}${path}`);
      return await r.json();
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error('chrome did not come up');
}

let seq = 0;
function rpc(ws, method, params = {}) {
  const id = ++seq;
  return new Promise((resolve, reject) => {
    const onMsg = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== id) return;
      ws.removeEventListener('message', onMsg);
      message.error ? reject(new Error(`${method}: ${JSON.stringify(message.error)}`)) : resolve(message.result);
    };
    ws.addEventListener('message', onMsg);
    ws.send(JSON.stringify({ id, method, params }));
  });
}

const targets = await json('/json/list');
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
await rpc(ws, 'Runtime.enable');
await rpc(ws, 'Page.enable');
await rpc(ws, 'Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await rpc(ws, 'Runtime.evaluate', { expression: 'window.__fail=[];addEventListener("error",e=>window.__fail.push(String(e.message)))' });
await rpc(ws, 'Page.navigate', { url: base });
await new Promise((r) => setTimeout(r, 1200));

const press = async (code, key) => {
  await rpc(ws, 'Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: 0 });
  await rpc(ws, 'Input.dispatchKeyEvent', { type: 'keyUp', code, key });
  await new Promise((r) => setTimeout(r, 60));
};

// A short play session: start, pick each tool, work a bed, move, end a day, open and close panels.
await press('Space', ' ');
for (const code of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) await press(code, code);
for (const code of ['Digit1', 'Digit2', 'Digit3', 'Digit4']) await press(code, code.slice(-1));
await press('Space', ' ');
await press('KeyQ', 'q');
await press('KeyR', 'r');
await press('KeyE', 'e');
await press('KeyS', 's');
await press('KeyL', 'l');
await press('KeyL', 'l');
await press('KeyM', 'm');
await press('KeyM', 'm');
await press('KeyB', 'b');
await press('Escape', 'Escape');
await new Promise((r) => setTimeout(r, 400));

const read = async (expression) => {
  const r = await rpc(ws, 'Runtime.evaluate', { expression, returnByValue: true });
  return r.result.value;
};
const status = await read('document.getElementById("status").textContent');
const fails = await read('JSON.stringify(window.__fail)');
const canvasOk = await read('(()=>{const c=document.getElementById("game");const g=c.getContext("2d");const d=g.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4000)if(d[i]!==d[0]||d[i+1]!==d[1])n++;return n})()');
console.log('status line:', status);
console.log('page errors:', fails);
console.log('distinct pixel samples (blank page would be ~0):', canvasOk);
ws.close();
chrome.kill();
