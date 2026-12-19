# 火影忍者 · 木叶战记 网页版

[进入网页版](https://konoha-senki-web.pages.dev/) · [关卡入口](src/data/stages.js) · [战斗规则](src/core/combatRules.js)

在格子地图上安排站位、分配查克拉，用忍术改变战场。主线第 36 至 66 关加入了查克拉阵、撞击和地形变化。主菜单的「附加内容」另有「三对三 · 夺阵」，占阵计分、推演和警戒仅在这个模式生效。

## 第一次运行

本地运行需要 Node.js 24 和浏览器，无需安装其他依赖。下载仓库并解压，或用 Git 克隆。

```sh
git clone https://github.com/ajcjej1/konoha-senki-web.git
cd konoha-senki-web
```

- Windows 下双击 `start-local.cmd`。保持命令窗口开启。
- macOS 或 Linux 下在仓库根目录运行 `HOST=127.0.0.1 PORT=8766 node tools/multiplayer-server.mjs`。

用浏览器打开 [本地游戏](http://127.0.0.1:8766/)，按 Ctrl+C 停止服务。游戏通过 HTTP 加载模块和资源，直接双击 HTML 可能无法运行。

## 操作与存档

| 操作 | 按键 |
| --- | --- |
| 移动光标 | WASD 或方向键 |
| 确定 | Z、J 或鼠标左键 |
| 取消 | X、K 或鼠标右键 |
| 切换页签 | Q、E |
| 演出倍速 | 1 至 4 |

浏览器按站点保存进度和音量。换电脑、换浏览器或改用本地网址时，原存档不会跟随 Git 仓库同步。

## 开发与验证

| 路径 | 内容 |
| --- | --- |
| `index.html`、`styles/` | 页面入口和布局 |
| `src/core/` | 战斗结算、AI、存档和音频 |
| `src/data/`、`data/` | 角色、地图和关卡配置 |
| `src/screens/` | 菜单、战场绘制和交互 |
| `assets/` | 运行所需图像、音乐和音效 |
| `tools/multiplayer-server.mjs` | 本地网页服务与联机房间中继 |
| `tests/` | 数据、战斗和浏览器回归测试 |

运行静态检查。

```sh
node tests/regression.mjs --static
```

浏览器测试还需要 Playwright 和可用的 Chrome、Edge 或 Chromium。首次运行时可在仓库根目录执行以下命令。

```sh
npm install --no-save playwright
npx playwright install chromium
node --test "tests/*.test.mjs"
node tests/regression.mjs
```

静态站点只需发布 `index.html`、`assets/`、`data/`、`src/` 和 `styles/`。联机中继需单独运行 Node.js 服务。

本仓库不包含 ROM、个人存档或部署凭据。角色、图像、音乐及其他第三方素材的权利归各自权利人所有。
