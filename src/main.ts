import { initApp } from './engine/app';
import { createGame } from './engine/scene';
import { GalleryScene } from './scenes/gallery';
import { CombatScene } from './scenes/combat';
import { RunState } from './core/run';

const { app, root } = await initApp();
const game = createGame(app, root);
game.register('gallery', g => new GalleryScene(g));
game.register('combat', g => new CombatScene(g));

// TODO(Task 14/15)：主菜单/地图场景就绪后改回正式流程。
// 临时入口：新建测试 Run 直开一场战斗。
game.run = RunState.newRun();
game.goto('combat', { enemies: ['slime'], kind: 'normal' });

// 开发调试句柄（供浏览器控制台/自动化检查用）
(globalThis as { __game?: unknown }).__game = { app, root, game };
