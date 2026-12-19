export const otherSide = side => side === 'player' ? 'enemy' : 'player';

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

class Transport {
  constructor(side) { this.side = side; this.inbox = []; }

  listen(handler) {
    this.handler = handler;
    while (this.handler && this.inbox.length) this.handler(this.inbox.shift());
    return () => { if (this.handler === handler) this.handler = null; };
  }

  emit(message) {
    if (this.handler) this.handler(message);
    else this.inbox.push(message);
  }

  lost() {
    if (this.closed) return;
    this.close();
    this.emit({ type: 'peer-left' });
  }
}

export class RoomRelayTransport extends Transport {
  static async available() {
    if (!['http:', 'https:'].includes(location.protocol)) return false;
    try {
      const response = await fetch('./index.html', { method: 'HEAD', signal: AbortSignal.timeout(4000) });
      return response.headers.get('X-Konoha-Relay') === '1';
    } catch { return false; }
  }

  static async connect(code = '') {
    if (code && !/^\d{4}$/.test(code)) throw new Error('请输入 4 位房号。');
    const response = await fetch(code ? `/api/rooms/${code}/join` : '/api/rooms', { method: 'POST' });
    const data = await response.json();
    if (data.error) throw new Error(data.error);
    return new RoomRelayTransport(data);
  }

  constructor({ code, token, side }) {
    super(side);
    this.code = code;
    this.path = `/api/rooms/${code}`;
    this.headers = { Authorization: `Bearer ${token}` };
    this.controller = new AbortController();
    this.clientSeq = 0;
    this.tail = Promise.resolve();
    this.poll();
    this.unload = () => this.close();
    window.addEventListener('pagehide', this.unload);
  }

  async poll() {
    let since = 0;
    let failures = 0;
    while (!this.closed) {
      try {
        const signal = AbortSignal.any([this.controller.signal, AbortSignal.timeout(6500)]);
        const response = await fetch(`${this.path}/poll?since=${since}`, { headers: this.headers, signal });
        const data = await response.json();
        if (data.error) { this.lost(); return; }
        failures = 0;
        since = data.seq;
        for (const { message } of data.events) this.emit(message);
        if (data.closed) { this.close(); return; }
      } catch {
        if (this.closed) return;
        if (++failures === 3) { this.lost(); return; }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }

  send(message) {
    if (this.closed) return Promise.resolve(false);
    const body = JSON.stringify({ clientSeq: ++this.clientSeq, message });
    this.tail = this.tail.then(async () => {
      if (this.closed) return false;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const signal = AbortSignal.any([this.controller.signal, AbortSignal.timeout(4000)]);
          const response = await fetch(`${this.path}/send`, { method: 'POST', headers: this.headers, body, signal });
          if ((await response.json()).ok) return true;
          break;
        } catch { if (this.closed) return false; }
      }
      this.lost();
      return false;
    });
    return this.tail;
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.controller.abort();
    window.removeEventListener('pagehide', this.unload);
    fetch(`${this.path}/leave`, { method: 'POST', headers: this.headers, keepalive: true }).catch(() => {});
  }
}

export function encodeInvite(description) {
  return btoa(JSON.stringify({ v: 1, type: description.type, sdp: description.sdp }));
}

export function decodeInvite(code, expectedType) {
  try {
    if (typeof code !== 'string' || code.length > 48_000) throw new Error();
    const { v, type, sdp } = JSON.parse(atob(code.replace(/\s/g, '')));
    if (v !== 1 || type !== expectedType || typeof sdp !== 'string' || !/^v=0\r?\n/.test(sdp)) throw new Error();
    return { type, sdp };
  } catch { throw new Error(expectedType === 'offer' ? '邀请码无效。' : '应答码无效。'); }
}

export class WebRtcP2PTransport extends Transport {
  constructor(side) {
    super(side);
    this.peer = new RTCPeerConnection({ iceServers: [] });
    this.peer.ondatachannel = event => this.bindChannel(event.channel);
    this.peer.onconnectionstatechange = () => {
      clearTimeout(this.disconnectTimer);
      if (this.peer.connectionState === 'failed') this.lost();
      if (this.peer.connectionState === 'disconnected') this.disconnectTimer = setTimeout(() => this.lost(), 7500);
    };
    this.unload = () => this.close();
    window.addEventListener('pagehide', this.unload);
  }

  bindChannel(channel) {
    this.channel = channel;
    const open = () => this.emit({ type: 'peer-joined' });
    if (channel.readyState === 'open') open();
    else channel.onopen = open;
    channel.onclose = () => this.lost();
    channel.onerror = () => this.lost();
    channel.onmessage = event => {
      if (typeof event.data !== 'string' || event.data.length > 24000) return;
      try { this.emit(JSON.parse(event.data)); } catch { this.lost(); }
    };
  }

  async localCode(description) {
    await this.peer.setLocalDescription(description);
    if (this.peer.iceGatheringState !== 'complete') await new Promise(resolve => {
      const done = () => {
        clearTimeout(timer);
        this.peer.removeEventListener('icegatheringstatechange', change);
        resolve();
      };
      const change = () => { if (this.peer.iceGatheringState === 'complete') done(); };
      const timer = setTimeout(done, 4500);
      this.peer.addEventListener('icegatheringstatechange', change);
      change();
    });
    return encodeInvite(this.peer.localDescription);
  }

  async offer() {
    this.bindChannel(this.peer.createDataChannel('battle', { ordered: true }));
    return this.localCode(await this.peer.createOffer());
  }

  async answer(offer) {
    await this.peer.setRemoteDescription(decodeInvite(offer, 'offer'));
    return this.localCode(await this.peer.createAnswer());
  }

  accept(answer) { return this.peer.setRemoteDescription(decodeInvite(answer, 'answer')); }

  get hasCandidates() {
    return [this.peer.localDescription, this.peer.remoteDescription].every(description => /^a=candidate:/m.test(description?.sdp ?? ''));
  }

  async send(message) {
    if (this.channel?.readyState !== 'open') return false;
    try { this.channel.send(JSON.stringify(message)); return true; }
    catch { this.lost(); return false; }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.disconnectTimer);
    window.removeEventListener('pagehide', this.unload);
    this.channel?.close();
    this.peer.close();
  }
}
