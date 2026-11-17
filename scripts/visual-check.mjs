#!/usr/bin/env node
//
// Screenshot the real app, with a real circuit in it.
//
// The engine has tests; the canvas does not, and some of what can go wrong
// there is invisible to anything but a picture. A component that stops
// redrawing still has all its markup, just with stale numbers in it, so the
// page stays valid and the tests stay green while the circuit on screen
// comes apart.
//
// Usage:
//   node scripts/visual-check.mjs                 one shot of the demo circuit
//   node scripts/visual-check.mjs --circuit latch the feedback-loop circuit
//   node scripts/visual-check.mjs --zoom 4        click zoom in 4 times first
//   node scripts/visual-check.mjs --dark          dark mode
//   node scripts/visual-check.mjs --out shot.png  where to write it
//
// Needs a chromium on PATH. It writes the page to a temporary directory and
// serves it over localhost, because a packaged browser usually cannot read
// files from a temporary path directly.

import { spawn, execSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, cpSync, existsSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const next = process.argv[i + 1];
  return next && !next.startsWith('--') ? next : true;
}

const circuitName = arg('circuit', 'demo');
const zoomClicks = Number(arg('zoom', 0)) || 0;
const dark = !!arg('dark', false);
const outPath = resolve(String(arg('out', join(root, 'visual-check.png'))));
const width = Number(arg('width', 1400)) || 1400;
const height = Number(arg('height', 860)) || 860;

// --- The circuits -------------------------------------------------------

async function buildCircuit(name) {
  globalThis.window = { innerWidth: width, innerHeight: height };
  globalThis.document = {
    createElement: () => ({ click() {}, setAttribute() {}, style: {} }),
    body: { appendChild() {}, removeChild() {} },
  };
  let saved = null;
  globalThis.localStorage = {
    getItem: () => null,
    setItem: (_k, v) => { saved = v; },
    removeItem() {}, clear() {},
  };
  const quiet = console.log;
  console.log = () => {};

  const sim = await import(join(root, 'src/sim.js'));
  const place = (type, x, y) => sim.addModuleInstance(type, x, y);
  const set = (key, value) => { sim.getActiveSystem()[key].State = value; };

  if (name === 'latch') {
    // A cross-coupled NOR latch: two of its wires run backwards, which is
    // the shape the router has to handle.
    const s = place('IN', 140, 180);
    const r = place('IN', 140, 380);
    const n1 = place('NOR', 380, 190);
    const n2 = place('NOR', 380, 340);
    const q = place('OUT', 640, 200);
    const qb = place('OUT', 640, 350);
    sim.createWire(r, 0, n1, 0);
    sim.createWire(n2, 0, n1, 1);
    sim.createWire(s, 0, n2, 0);
    sim.createWire(n1, 0, n2, 1);
    sim.createWire(n1, 0, q, 0);
    sim.createWire(n2, 0, qb, 0);
    set(s, 1); set(r, 0);
  } else {
    // Something of everything the canvas has to draw: gates, a boxed
    // component, a clock, a display, crossing wires, and unknown signals.
    const a = place('IN', 120, 120);
    const b = place('IN', 120, 220);
    const clk = place('CLOCK', 120, 340);
    const and1 = place('AND', 320, 140);
    const xor1 = place('XOR', 320, 250);
    const not1 = place('NOT', 320, 360);
    const dff = place('DFF', 520, 160);
    const o1 = place('OUT', 760, 180);
    const o2 = place('OUT', 760, 280);
    const seg = place('7SEG', 560, 380);
    sim.createWire(a, 0, and1, 0);
    sim.createWire(b, 0, and1, 1);
    sim.createWire(a, 0, xor1, 0);
    sim.createWire(b, 0, xor1, 1);
    sim.createWire(clk, 0, not1, 0);
    sim.createWire(and1, 0, dff, 0);
    sim.createWire(clk, 0, dff, 1);
    sim.createWire(dff, 0, o1, 0);
    sim.createWire(dff, 1, o2, 0);
    sim.createWire(xor1, 0, seg, 0);
    sim.createWire(not1, 0, seg, 1);
    set(a, 1); set(b, 0);

    // Labels on all four sides, since each is positioned differently.
    sim.setModuleLabel(a, 'input A', 'top');
    sim.setModuleLabel(b, 'input B', 'left');
    sim.setModuleLabel(clk, 'clock', 'bottom');
    sim.setModuleLabel(dff, 'store', 'right');
  }

  for (let i = 0; i < 12; i++) sim.simulate();
  sim.saveToLocalStorage();
  console.log = quiet;
  return saved;
}

// --- The page that drives the app ---------------------------------------

function driverPage(circuitJson) {
  return `<!doctype html><meta charset=utf-8><title>visual check</title>
<style>html,body{margin:0;height:100%}iframe{width:${width}px;height:${height}px;border:0;display:block}</style>
<iframe id=app></iframe>
<script>
try {
  localStorage.setItem('circuit-data', ${JSON.stringify(circuitJson)});
  localStorage.setItem('darkMode', ${JSON.stringify(String(dark))});
} catch (e) {}

const frame = document.getElementById('app');
frame.src = './index.html';

frame.onload = () => setTimeout(() => {
  const clicks = ${zoomClicks};
  if (!clicks) return;
  const d = frame.contentDocument, w = frame.contentWindow;
  const buttons = [...d.querySelectorAll('.zoom-control-btn')];
  if (buttons.length < 2) return;
  const button = clicks > 0 ? buttons[buttons.length - 1] : buttons[0];
  let left = Math.abs(clicks);
  (function step() {
    if (left-- <= 0) return;
    button.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    setTimeout(step, 250);
  })();
}, 2000);
</script>`;
}

// --- Serve and shoot -----------------------------------------------------

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json',
};

function serve(dir) {
  const server = createServer((req, res) => {
    const path = join(dir, decodeURIComponent(req.url.split('?')[0]));
    try {
      if (!statSync(path).isFile()) throw new Error('not a file');
      const ext = path.slice(path.lastIndexOf('.'));
      res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream' });
      res.end(readFileSync(path));
    } catch {
      res.writeHead(404).end('not found');
    }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

function chromium() {
  for (const name of ['chromium', 'chromium-browser', 'google-chrome', 'chrome']) {
    try {
      return execSync(`command -v ${name}`, { encoding: 'utf8' }).trim();
    } catch { /* keep looking */ }
  }
  return null;
}

const dist = join(root, 'dist');
if (!existsSync(join(dist, 'index.html'))) {
  console.error('No build found. Run `npm run build` first.');
  process.exit(1);
}

const browser = chromium();
if (!browser) {
  console.error('No chromium found on PATH, so there is nothing to take the picture with.');
  process.exit(1);
}

/**
 * The path the build expects to be served from.
 *
 * Vite is configured with a base path, and the built page asks for its
 * assets by absolute URL. Serve it anywhere else and every one of them is a
 *404, which renders as a perfectly blank page rather than an error.
 */
function basePath() {
  try {
    const config = readFileSync(join(root, 'vite.config.js'), 'utf8');
    const match = /base:\s*['"]([^'"]+)['"]/.exec(config);
    if (match) return match[1].replace(/^\/|\/$/g, '');
  } catch { /* fall through to serving from the root */ }
  return '';
}

const work = mkdtempSync(join(tmpdir(), 'circuitsim-visual-'));
const base = basePath();
const site = join(work, 'app');
const appDir = base ? join(site, base) : site;
cpSync(dist, appDir, { recursive: true });
writeFileSync(join(appDir, 'visual-check.html'), driverPage(await buildCircuit(circuitName)));

const server = await serve(site);
const { port } = server.address();
const url = `http://127.0.0.1:${port}/${base ? base + '/' : ''}visual-check.html`;

/**
 * Somewhere the browser is actually allowed to write.
 *
 * A snap-packaged browser is confined: it can only write inside its own
 * directory under the home folder, not to a temporary path and not to the
 * project. The shot is taken there and moved into place afterwards.
 */
function stagingDir() {
  if (browser.includes('/snap/')) {
    const name = browser.split('/').filter(Boolean).pop();
    const snapDir = join(homedir(), 'snap', name, 'common');
    if (existsSync(snapDir)) return mkdtempSync(join(snapDir, 'shot-'));
  }
  return mkdtempSync(join(tmpdir(), 'circuitsim-shot-'));
}

const staging = join(stagingDir(), 'shot.png');
const budget = 4000 + zoomClicks * 300;

await new Promise((done) => {
  const child = spawn(browser, [
    '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    `--virtual-time-budget=${budget}`,
    `--screenshot=${staging}`,
    `--window-size=${width},${height}`,
    url,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let errors = '';
  child.stderr.on('data', (chunk) => { errors += chunk; });
  child.on('exit', () => {
    if (!existsSync(staging)) {
      console.error('The browser did not produce an image.');
      console.error(errors.split('\n').filter((l) => !/fontconfig/i.test(l)).slice(-5).join('\n'));
    }
    done();
  });
});

server.close();

if (existsSync(staging)) {
  cpSync(staging, outPath);
  console.log(`${circuitName} circuit, zoom ${zoomClicks >= 0 ? '+' : ''}${zoomClicks}, ${dark ? 'dark' : 'light'} -> ${outPath}`);
}
rmSync(work, { recursive: true, force: true });
rmSync(dirname(staging), { recursive: true, force: true });
