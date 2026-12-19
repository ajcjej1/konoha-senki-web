import assert from 'node:assert/strict';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);

export function loadPlaywright() {
  const choices = [
    process.env.PLAYWRIGHT_MODULE, 'playwright', 'playwright-core',
    resolve(dirname(process.execPath), '../node_modules/playwright'),
    resolve(dirname(process.execPath), '../node_modules/playwright-core'),
    process.env.USERPROFILE && join(process.env.USERPROFILE,
      '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),
  ].filter(Boolean);
  for (const name of choices) {
    if (name === 'playwright' || name === 'playwright-core' || existsSync(name)) {
      try { return require(name); }
      catch (error) {
        if (error.code !== 'MODULE_NOT_FOUND') throw error;
      }
    }
  }
  throw new Error('找不到已有的 Playwright。可用 PLAYWRIGHT_MODULE 指定已安装的 Playwright 模块目录。');
}

export function installedBrowser(chromium) {
  const systemDirs = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  return [
    process.env.CHROME_BIN,
    ...systemDirs.flatMap(dir => [join(dir, 'Google/Chrome/Application/chrome.exe'),
      join(dir, 'Microsoft/Edge/Application/msedge.exe')]),
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', chromium.executablePath(),
  ].find(file => file && existsSync(file));
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg',
};

function serve(req, res) {
  try {
    const reqPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const filename = resolve(root, '.' + (reqPath === '/' ? '/index.html' : reqPath));
    const rel = relative(root, filename);
    if (rel.startsWith('..') || isAbsolute(rel)) return res.writeHead(403).end();
    const info = statSync(filename, { throwIfNoEntry: false });
    if (!info?.isFile()) return res.writeHead(404).end();
    const type = types[extname(filename)] ?? 'application/octet-stream';
    const headers = { 'Content-Type': type, 'Content-Length': info.size, 'Accept-Ranges': 'bytes' };
    let options;
    if (req.headers.range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range);
      const start = Number(match?.[1]);
      const end = Math.min(info.size - 1, match?.[2] ? Number(match[2]) : info.size - 1);
      if (!match || start > end) return res.writeHead(416, { 'Content-Range': 'bytes */' + info.size }).end();
      options = { start, end };
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size;
      headers['Content-Length'] = end - start + 1;
    }
    res.writeHead(options ? 206 : 200, headers);
    if (req.method === 'HEAD') return res.end();
    const stream = createReadStream(filename, options);
    res.on('close', () => stream.destroy());
    stream.on('error', error => res.destroy(error));
    stream.pipe(res);
  } catch {
    res.writeHead(400).end();
  }
}

export async function openServer(port = 0, retries = 12) {
  const server = createServer(serve);
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      // Windows can assign a low ephemeral port (e.g. 6697) blocked by Chrome.
      const listenPort = port || 49152 + Math.floor(Math.random() * 16384);
      server.listen(listenPort, '127.0.0.1', resolve);
    });
    return { url: 'http://127.0.0.1:' + server.address().port, server };
  } catch (error) {
    if (!port && retries && ['EADDRINUSE', 'EACCES'].includes(error.code)) return openServer(0, retries - 1);
    if (!port || error.code !== 'EADDRINUSE') throw error;
    const url = 'http://127.0.0.1:' + port;
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    assert(response.ok && (await response.text()).includes('id="game-canvas"'), '指定端口已被其他服务占用：' + port);
    return { url };
  }
}

export async function withRound4Page(viewport, exercise) {
  const web = await openServer();
  let browser;
  try {
    const { chromium } = loadPlaywright();
    browser = await chromium.launch({ executablePath: installedBrowser(chromium), args: ['--mute-audio'] });
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1, hasTouch: viewport.width <= 460 });
    const errors = [];
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('pageerror', err => errors.push(err.message));
    page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()); });
    page.setDefaultTimeout(7000);
    await exercise(page, web.url);
    assert.deepEqual(errors, [], '浏览器控制台、页面异常与 HTTP 错误');
  } finally {
    await browser?.close();
    await new Promise(resolve => web.server.close(resolve));
  }
}
