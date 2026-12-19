import { ACTORS } from '../data/actors.js';
import { customFreeBattle, FREE_BATTLE_LEVEL } from '../data/customPlay.js';
import { SKILLS } from '../data/skills.js';
import { TOOLS } from '../data/tools.js';
import { ATTRIBUTE_TRAINING, computeStatsAtLevel, MAX_LEVEL } from '../core/growth.js';
import { RoomRelayTransport, WebRtcP2PTransport } from '../core/multiplayer.js';
import { addLevelControl, runFreeSetup } from './optionalModes.js';

function readTeam(team) {
  if (!Array.isArray(team) || team.length !== 3) throw new Error('阵容必须有三名角色。');
  return team.map(member => {
    const actor = customFreeBattle.roster.find(entry => entry.actorId === member?.actorId);
    if (!actor) throw new Error('阵容含有无效角色。');
    if (!member.saved) return { actorId: actor.actorId };
    if (![1, 2, 3].includes(actor.actorId) || !Array.isArray(member.skills) || !Array.isArray(member.gear)) throw new Error('第七班存档数据无效。');
    const ranks = (keys, values, limit) => Object.fromEntries(keys.map(key => [key, Math.max(0, Math.min(limit, Math.trunc(Number(values?.[key])) || 0))]));
    const skills = [...new Set(member.skills.filter(id => typeof id === 'string' && Object.hasOwn(SKILLS, id)))].slice(0, 24);
    return { actorId: actor.actorId, saved: true, skills, gear: member.gear.filter(id => typeof id === 'string' && TOOLS[id]?.kind === 'gear').slice(0, 9),
      attrRanks: ranks(Object.keys(ATTRIBUTE_TRAINING), member.attrRanks, 20), skillRanks: ranks(skills, member.skillRanks, 3) };
  });
}

function createStage(config, player, enemy, seed, transport) {
  const map = customFreeBattle.maps.find(entry => entry.mapId === config.mapId);
  const level = config.level;
  if (!map || !Number.isInteger(level) || level < 1 || level > MAX_LEVEL || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw new Error('对战设置无效。');
  const spawn = (team, cells, offset) => readTeam(team).map((member, index) => {
    const entry = customFreeBattle.roster.find(unit => unit.actorId === member.actorId);
    const params = computeStatsAtLevel(ACTORS[member.actorId], level, member.attrRanks);
    return { ...entry, ...member, ...cells[index], level, params, slot: offset + index, gear: (member.gear ?? entry.gear).slice(0, params.tools) };
  });
  return { ...map, free: true, hotseatPvp: true, online: transport, matchSeed: seed,
    playerUnits: spawn(player, map.playerSpawns, 0), enemies: spawn(enemy, map.enemySpawns, 3), scoreRule: { enemyScores: {} } };
}

export function openMultiplayerLobby({ uiLayer, gameState, onStart, onBack }) {
  let connection;
  let unlisten;
  let disposed = false;
  let transferred = false;
  let generation = 0;
  let connected = false;
  let myTeam;
  let rivalTeam;
  let config = { mapId: customFreeBattle.maps[0].mapId, level: FREE_BATTLE_LEVEL, revision: 0 };
  uiLayer.innerHTML = `<section class="catalog-screen" id="multiplayer-lobby">
    <header class="gba-panel gba-panel-title"><b>联机游戏</b><button type="button" id="mp-back">返回据点</button></header>
    <nav class="catalog-tabs" aria-label="联机模式">
      <button type="button" data-mp-tab="room">房间号联机</button>
      <button type="button" data-mp-tab="rtc">P2P 邀请码</button>
      <button type="button" data-mp-tab="local">本机双人同屏</button>
    </nav>
    <div class="gba-panel catalog-scroll" style="padding:.65em" id="mp-content"></div>
    <div class="gba-panel catalog-totals" id="mp-status" role="status"></div>
  </section>`;
  const panel = uiLayer.querySelector('#mp-content');
  const status = uiLayer.querySelector('#mp-status');
  const tabs = [...uiLayer.querySelectorAll('[data-mp-tab]')];

  function release() {
    unlisten?.();
    unlisten = null;
    connection?.close();
    connection = null;
    connected = false;
    myTeam = rivalTeam = null;
  }

  function onlineConfig() {
    const host = connection.side === 'player';
    panel.innerHTML = `<p id="mp-side">${host ? '1P 蓝方 · 房主' : '2P 红方 · 客机'}</p>
      <label>地图 <select id="mp-map"></select></label> <span id="mp-level"></span>
      <p><label>阵容来源 <select id="mp-source"><option value="roster">自由阵容（${customFreeBattle.roster.length} 人）</option><option value="saved">当前存档第七班</option></select></label></p>
      <div id="mp-team" style="display:flex;flex-wrap:wrap;gap:.35em"></div>
      <p><button type="button" id="mp-ready">准备就绪</button></p>`;
    const map = panel.querySelector('#mp-map');
    for (const entry of customFreeBattle.maps) map.add(new Option(entry.title, entry.mapId));
    const level = addLevelControl(panel.querySelector('#mp-level'));
    const slots = panel.querySelector('#mp-team');
    const selects = [0, 1, 2].map((idx) => {
      const select = document.createElement('select');
      select.setAttribute('aria-label', `队员 ${idx + 1}`);
      for (const entry of customFreeBattle.roster) select.add(new Option(entry.name, entry.actorId));
      select.selectedIndex = idx + (host ? 0 : 3);
      slots.append(select);
      return select;
    });
    const source = panel.querySelector('#mp-source');
    const ready = panel.querySelector('#mp-ready');
    source.onchange = () => { slots.hidden = source.value === 'saved'; };
    map.disabled = level.disabled = !host;
    function renderConfig() {
      map.value = config.mapId;
      level.value = config.level;
      level.dispatchEvent(new Event('change'));
    }
    renderConfig();
    function statusLine() {
      status.textContent = `己方${myTeam ? '已准备' : '配置中'} · 对手${rivalTeam ? '已准备' : '配置中'}`;
      ready.textContent = myTeam ? '已准备就绪' : '准备就绪';
      ready.disabled = source.disabled = Boolean(myTeam);
      for (const select of selects) select.disabled = Boolean(myTeam);
      map.disabled = level.disabled = !host || Boolean(myTeam);
    }
    function update() {
      if (!host || myTeam) return;
      config = { mapId: Number(map.value), level: Number(level.value), revision: config.revision + 1 };
      myTeam = rivalTeam = null;
      connection.send({ type: 'config', config });
      statusLine();
    }
    map.onchange = level.onchange = update;
    function sendTeam(team) {
      myTeam = team;
      connection.send({ type: 'team', revision: config.revision, team });
      statusLine();
      startIfReady();
    }
    ready.onclick = () => {
      try {
        if (myTeam) return;
        const team = source.value === 'saved' ? [1, 2, 3].map(actorId => {
          const member = gameState.party.find(entry => entry.actorId === actorId);
          if (!member) throw new Error('当前进度缺少第七班成员。');
          return { actorId, saved: true, skills: member.learnedSkills, gear: member.equippedTools, attrRanks: member.attrRanks, skillRanks: member.skillRanks };
        }) : selects.map(select => ({ actorId: Number(select.value) }));
        sendTeam(readTeam(team));
      } catch (error) { status.textContent = error.message; }
    };
    statusLine();
    if (host) connection.send({ type: 'config', config });
    return { renderConfig, statusLine };
  }

  function launch(message) {
    if (transferred) return;
    const stage = createStage(message.config, message.player, message.enemy, message.matchSeed, connection);
    transferred = true;
    unlisten?.();
    unlisten = null;
    onStart(stage);
  }

  let launching = false;
  async function startIfReady() {
    if (launching || !myTeam || !rivalTeam || connection.side !== 'player') return;
    const current = connection;
    const message = { type: 'matchStart', config, player: myTeam, enemy: rivalTeam,
      matchSeed: crypto.getRandomValues(new Uint32Array(1))[0] };
    launching = true;
    if (await current.send(message) && connection === current && !disposed) launch(message);
    launching = false;
  }

  function attach(transport) {
    connection = transport;
    let controls;
    unlisten = transport.listen(message => {
      if (!message || typeof message.type !== 'string') return;
      try {
        if (message.type === 'peer-left') {
          status.textContent = '连接已结束，请重新创建或加入。';
          return;
        }
        if (message.type === 'peer-joined' && !connected) {
          connected = true;
          controls = onlineConfig();
        }
        if (!connected) return;
        if (message.type === 'config' && transport.side === 'enemy') {
          const next = message.config;
          if (!customFreeBattle.maps.some(map => map.mapId === next?.mapId)
              || !Number.isInteger(next.level) || next.level < 1 || next.level > MAX_LEVEL
              || !Number.isSafeInteger(next.revision) || next.revision < config.revision) return;
          config = next;
          myTeam = rivalTeam = null;
          controls.renderConfig();
          controls.statusLine();
        }
        if (message.type === 'team' && message.revision === config.revision) {
          rivalTeam = message.team ? readTeam(message.team) : null;
          controls.statusLine();
          startIfReady();
        }
        if (message.type === 'matchStart' && transport.side === 'enemy' && myTeam && message.config?.revision === config.revision) launch(message);
      } catch (error) { status.textContent = error.message; }
    });
  }

  function renderTab(tab) {
    const id = ++generation;
    release();
    config = { mapId: customFreeBattle.maps[0].mapId, level: FREE_BATTLE_LEVEL, revision: 0 };
    status.textContent = '';
    for (const item of tabs) item.setAttribute('aria-pressed', String(item.dataset.mpTab === tab));
    const active = () => !disposed && id === generation;
    const task = (button, run) => button.onclick = async () => {
      button.disabled = true;
      try { await run(); }
      catch (error) { if (active()) status.textContent = error.message; }
      finally { if (active()) button.disabled = false; }
    };
    if (tab === 'local') {
      panel.innerHTML = '<button type="button" id="mp-local">配置本机双人</button>';
      panel.querySelector('#mp-local').onclick = () => runFreeSetup(uiLayer, customFreeBattle, onStart, onBack, { hotseatPvp: true });
      return;
    }
    if (tab === 'room') {
      panel.innerHTML = `<p><button type="button" id="mp-create" disabled>创建房间</button> <output id="mp-room-code"></output></p>
        <label>房号 <input id="mp-room-input" inputmode="numeric" maxlength="4" size="6"></label>
        <button type="button" id="mp-join" disabled>加入房间</button>`;
      const create = panel.querySelector('#mp-create');
      const join = panel.querySelector('#mp-join');
      status.textContent = '正在检测房间服务…';
      RoomRelayTransport.available().then(available => {
        if (!active()) return;
        create.disabled = join.disabled = !available;
        status.textContent = available ? '创建房间后，把 4 位房号告诉对手。' : '房间服务未启动，可使用 P2P 邀请码或本机双人同屏。';
      });
      for (const button of [create, join]) task(button, async () => {
        if (connection || create.disabled && join.disabled) return;
        const code = button === join ? panel.querySelector('#mp-room-input').value.trim() : '';
        if (button === join && !/^\d{4}$/.test(code)) throw new Error('请输入 4 位房号。');
        const transport = await RoomRelayTransport.connect(code);
        if (!active() || connection) return transport.close();
        panel.querySelector('#mp-room-code').textContent = transport.code;
        status.textContent = '等待对手加入…';
        attach(transport);
      });
      return;
    }
    panel.innerHTML = `<label>邀请码 / 应答码 <textarea id="mp-rtc-in" rows="3" style="width:100%"></textarea></label>
      <p><button type="button" id="mp-offer">生成邀请码</button> <button type="button" id="mp-answer">生成应答码</button>
      <button type="button" id="mp-accept">接受应答码</button></p>
      <label>发送给对手 <textarea id="mp-rtc-out" rows="3" style="width:100%" readonly></textarea></label>`;
    status.textContent = '交换邀请码和应答码后连接。直连需要两端网络可达。';
    const input = panel.querySelector('#mp-rtc-in');
    const output = panel.querySelector('#mp-rtc-out');
    for (const [selector, side, method] of [['#mp-offer', 'player', 'offer'], ['#mp-answer', 'enemy', 'answer']]) task(panel.querySelector(selector), async () => {
      release();
      const transport = new WebRtcP2PTransport(side);
      attach(transport);
      try {
        const code = await transport[method](input.value);
        if (active() && connection === transport && !connected) {
          output.value = code;
          status.textContent = '请把生成的代码发送给对手。';
        }
      } catch (error) { if (connection === transport) release(); throw error; }
    });
    task(panel.querySelector('#mp-accept'), async () => {
      if (!(connection instanceof WebRtcP2PTransport) || connection.side !== 'player') throw new Error('请先生成邀请码。');
      const transport = connection;
      await transport.accept(input.value);
      if (active() && connection === transport && !connected) status.textContent = transport.hasCandidates
        ? '正在建立直连…' : '双方未取得可用直连地址，可改用房间号联机。';
    });
  }

  uiLayer.querySelector('#mp-back').onclick = onBack;
  for (const tab of tabs) tab.onclick = () => renderTab(tab.dataset.mpTab);
  renderTab('room');
  return () => { disposed = true; if (!transferred) release(); };
}
