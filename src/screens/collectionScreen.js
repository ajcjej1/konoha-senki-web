import { TOOLS } from '../data/tools.js';
import { NINJA_CARD_PROFILES } from '../data/customPlay.js';

function collectCards(inventories) {
  const cards = new Map();
  for (const inventory of inventories) {
    for (const [id, amount] of Object.entries(inventory ?? {})) {
      const item = TOOLS[id];
      const name = item?.name ?? amount?.name ?? id;
      const count = Math.floor(Number(amount?.count ?? amount));
      if (!Number.isFinite(count) || count <= 0) continue;
      if (!(name.startsWith('忍识卡') || id.startsWith('忍识卡')
          || item?.kind === 'card' || item?.category === 'card'
          || amount?.kind === 'card' || amount?.category === 'card')) continue;
      const profile = NINJA_CARD_PROFILES[id] ?? NINJA_CARD_PROFILES[name.replace('·', '・')];
      cards.set(id, { name, profile, count: Math.max(count, cards.get(id)?.count ?? 0) });
    }
  }
  return [...cards.values()].sort((a, b) =>
    (a.profile?.number ?? Infinity) - (b.profile?.number ?? Infinity) || a.name.localeCompare(b.name, 'zh-CN'));
}

export function openCollectionScreen({ uiLayer, inventories, onBack, onCharacters, combined = false }) {
  const cards = collectCards(inventories);
  uiLayer.innerHTML = `
    <section class="catalog-screen">
      <header class="gba-panel gba-panel-title">
        <div class="catalog-tabs">
          ${onCharacters ? '<button type="button" id="collection-characters">角色图鉴</button>' : ''}
          <button type="button" aria-pressed="true" class="catalog-active">收藏 / 忍识卡</button>
        </div>
        <button type="button" id="collection-back">返回</button>
      </header>
      <div class="gba-panel catalog-totals">
        <b>已收集 ${cards.length} 种${combined ? ' · 12 槽存档汇总' : ` · 共 ${cards.reduce((total, card) => total + card.count, 0)} 张`}</b>
      </div>
      <div class="catalog-scroll collection-grid"></div>
    </section>`;

  const grid = uiLayer.querySelector('.collection-grid');
  if (!cards.length) {
    const empty = document.createElement('p');
    empty.className = 'gba-panel collection-empty';
    empty.textContent = '暂无已收集的忍识卡。';
    grid.append(empty);
  }
  for (const card of cards) {
    const tile = document.createElement('article');
    tile.className = 'gba-panel collection-card';
    const title = document.createElement('strong');
    title.textContent = card.profile ? `${String(card.profile.number).padStart(2, '0')} · ${card.name}` : card.name;
    const amount = document.createElement('small');
    amount.textContent = `×${card.count}`;
    tile.append(title, amount);
    if (card.profile) {
      const bio = document.createElement('small');
      bio.textContent = card.profile.bio;
      tile.append(bio);
    }
    grid.append(tile);
  }

  uiLayer.querySelector('#collection-back').onclick = onBack;
  const characters = uiLayer.querySelector('#collection-characters');
  if (characters) characters.onclick = onCharacters;
  uiLayer.querySelector('#collection-back').focus();
}
