export function openTacticsMenu({ modal, stage, round, onRestart, onRetreat, onSuspend, onSurrender, onClose }) {
  function button(id, label, action) {
    const control = document.createElement('button');
    control.id = id;
    control.type = 'button';
    control.className = 'gba-menu-item';
    control.textContent = label;
    control.onclick = action;
    return control;
  }

  function close() {
    modal.hidden = true;
    modal.replaceChildren();
    onClose();
    document.getElementById('btn-tactics')?.focus();
  }

  function render(confirmation) {
    const panel = document.createElement('section');
    panel.className = 'gba-panel tactics-panel';
    const title = document.createElement('h3');
    title.textContent = confirmation?.prompt ?? '战术菜单';
    panel.append(title);
    if (confirmation) {
      panel.append(button('tactics-confirm', '确认', confirmation.action),
        button('tactics-close', '取消', () => render()));
    } else {
      const objectives = document.createElement('ul');
      const defaults = ['胜利：击败敌方单位', '败北：我方本体全灭'];
      for (const condition of stage.victoryConditions?.length ? stage.victoryConditions : defaults) {
        const item = document.createElement('li');
        item.textContent = condition;
        objectives.append(item);
      }
      if (!Array.from(objectives.children).some(item => item.textContent.includes('败北'))) {
        const item = document.createElement('li');
        item.textContent = defaults[1];
        objectives.append(item);
      }
      panel.append(objectives);
      if (stage.turnBonus) {
        const bonus = document.createElement('p');
        const remaining = Math.max(0, stage.turnBonus.cutoff - round + 1);
        bonus.textContent = remaining ? `回合奖励尚余 ${remaining} 回合（含当前回合）` : '回合奖励期限已过';
        if (stage.counterBonus) bonus.textContent += ` · 破绽体术反击 +${stage.counterBonus} 经验`;
        panel.append(bonus);
      }
      if (onSurrender) panel.append(button('tactics-surrender', '认输', () => render({ prompt: '确认认输？', action: onSurrender })));
      else panel.append(
        button('tactics-restart', '重新开始本关', () => render({ prompt: '重新开始本关？当前战斗进度将丢失。', action: onRestart })),
        button('tactics-retreat', stage.squadMatch?'返回布阵':'撤退返回据点', () => render({
          prompt:stage.squadMatch?'结束本局并返回布阵？':'撤退返回据点？当前战斗进度将丢失。', action: onRetreat })),
      );
      if (onSuspend) panel.append(button('tactics-suspend', '中断保存并返回标题', () => {
        try { onSuspend(); }
        catch { render(); modal.querySelector('h3').textContent = '中断存档失败，请检查浏览器存储空间。'; }
      }));
      panel.append(button('tactics-close', '继续战斗', close));
    }
    modal.replaceChildren(panel);
    modal.hidden = false;
    panel.querySelector('#tactics-close').focus();
  }
  render();
}
