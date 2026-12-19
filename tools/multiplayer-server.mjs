import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomBytes, randomInt } from 'node:crypto';

const project = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const roomTypes = new Set(['config', 'team', 'matchStart', 'action', 'checkpoint']);

export function multiplayerServer(root = project) {
  const rooms = new Map();
  const assetRoot = realpath(root);
  function wake(room) { for (const notify of room.waiters) notify(); }
  function append(room, side, message) {
    room.events.push({ seq: ++room.seq, side, message });
    if (room.events.length > 512) room.events.shift();
    wake(room);
  }
  function disconnect(room, side) {
    if (room.closed) return;
    room.closed = true;
    append(room, side, { type: 'peer-left' });
  }
  const expiry = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (now - room.updated > 900000) { disconnect(room, 'server'); rooms.delete(code); }
      else if (room.members.size === 2 && !room.closed) {
        for (const member of room.members.values()) {
          if (now - member.lastSeen > 20000) disconnect(room, member.side);
        }
      }
    }
  }, 3000).unref();

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === '/api/rooms/health' && req.method === 'GET') return send(200, { ok: true });
    if (url.pathname === '/api/rooms' && req.method === 'POST') {
      if (rooms.size >= 9000) return send(503, { error: '房间已满，请稍后重试。' });
      let code;
      do { code = String(randomInt(1000, 10000)); } while (rooms.has(code));
      const token = randomBytes(24).toString('hex');
      const now = Date.now();
      rooms.set(code, { seq: 0, events: [], waiters: new Set(), updated: now,
        members: new Map([[token, { side: 'player', lastSeen: now, sent: 0 }]]) });
      return send(200, { code, token, side: 'player' });
    }
    const route = /^\/api\/rooms\/(\d{4})\/(join|send|poll|leave)$/.exec(url.pathname);
    if (route) {
      const [, code, method] = route;
      const room = rooms.get(code);
      if (!room) return send(200, { error: '房间不存在或已过期。' });
      const now = Date.now();
      if (method === 'join' && req.method === 'POST') {
        if (room.closed || room.members.size !== 1) return send(200, { error: '房间已满或已关闭。' });
        const token = randomBytes(24).toString('hex');
        room.members.set(token, { side: 'enemy', lastSeen: now, sent: 0 });
        room.updated = now;
        append(room, 'server', { type: 'peer-joined' });
        return send(200, { code, token, side: 'enemy' });
      }
      const member = room.members.get(req.headers.authorization?.slice(7));
      if (!member) return send(200, { error: '房间凭据无效。' });
      member.lastSeen = room.updated = now;
      if (method === 'leave' && req.method === 'POST') {
        disconnect(room, member.side);
        return send(200, { ok: true });
      }
      if (method === 'send' && req.method === 'POST') {
        if (room.closed) return send(200, { error: '对手已离开。' });
        let raw = '';
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 24000) { send(413, { error: '消息过大。' }); return; }
        }
        let data;
        try { data = JSON.parse(raw); } catch { return send(400, { error: '消息格式无效。' }); }
        const { clientSeq, message } = data ?? {};
        if (!Number.isSafeInteger(clientSeq) || clientSeq < 1 || !roomTypes.has(message?.type)) return send(400, { error: '消息无效。' });
        if (clientSeq <= member.sent) return send(200, { ok: true });
        if (clientSeq !== member.sent + 1) return send(400, { error: '消息序号无效。' });
        if (room.closed) return send(200, { error: '对手已离开。' });
        member.sent = clientSeq;
        append(room, member.side, message);
        return send(200, { ok: true });
      }
      if (method === 'poll' && req.method === 'GET') {
        const since = Number(url.searchParams.get('since') ?? 0);
        if (!Number.isSafeInteger(since) || since < 0 || since > room.seq) return send(400, { error: '消息位置无效。' });
        if (since < room.seq - room.events.length) return send(200, { error: '同步记录已过期。' });
        if (since === room.seq && !room.closed) await new Promise(done => {
          function next() { clearTimeout(timer); res.off('close', next); room.waiters.delete(next); done(); }
          const timer = setTimeout(next, 3500);
          room.waiters.add(next);
          res.once('close', next);
        });
        if (!res.destroyed) return send(200, { seq: room.seq, closed: Boolean(room.closed), events: room.events.filter(event => event.seq > since && event.side !== member.side) });
        return;
      }
      return send(405, { error: '请求方法无效。' });
    }
    if (!['GET', 'HEAD'].includes(req.method)) return send(405, { error: '请求方法无效。' });
    const relative = decodeURIComponent(url.pathname).slice(1) || 'index.html';
    if (!/^(index\.html|(?:assets|data|src|styles)\/[^\\:]+)$/.test(relative)
        || relative.split('/').some(part => !part || part === '.' || part === '..')) return send(404, { error: '文件不存在。' });
    const rootPath = await assetRoot;
    const file = await realpath(resolve(rootPath, relative));
    if (!file.startsWith(rootPath + sep)) return send(404, { error: '文件不存在。' });
    const info = await stat(file);
    if (!info.isFile()) return send(404, { error: '文件不存在。' });
    let range;
    const headers = { 'Content-Type': mime[extname(file)] ?? 'application/octet-stream', 'Content-Length': info.size, 'Accept-Ranges': 'bytes', 'X-Konoha-Relay': '1' };
    const match = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), info.size - 1) : info.size - 1;
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${info.size}` }); res.end(); return; }
      range = { start, end };
      headers['Content-Range'] = `bytes ${start}-${end}/${info.size}`;
      headers['Content-Length'] = end - start + 1;
    }
    res.writeHead(range ? 206 : 200, headers);
    if (req.method === 'HEAD') res.end();
    else createReadStream(file, range).on('error', () => res.destroy()).pipe(res);
  }
  const server = createServer((req, res) => {
    const path=req.url ?? '';
    const art=path.startsWith('/assets/art/');
    const versioned=art && /[?&]v=[a-f\d]{12}(?:&|$)/.test(path);
    const cacheable=versioned || path.startsWith('/assets/audio/');
    res.setHeader('Cache-Control', cacheable ? 'public, max-age=3600' : art ? 'no-cache' : 'no-store');
    handle(req, res).catch(() => {
      if (res.headersSent) res.destroy();
      else { res.writeHead(404); res.end(); }
    });
  });
  server.on('close', () => { clearInterval(expiry); for (const room of rooms.values()) wake(room); });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = multiplayerServer();
  server.listen(Number(process.env.PORT ?? 8766), process.env.HOST ?? '0.0.0.0', () => {
    console.log(`Konoha multiplayer port ${server.address().port}`);
  });
}
