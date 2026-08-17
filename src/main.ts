import { initApp } from './engine/app';
import { createGame } from './engine/scene';
import { GalleryScene } from './scenes/gallery';
import { CombatScene } from './scenes/combat';
import { MenuScene } from './scenes/menu';
import { MapScene } from './scenes/map';
import { RewardScene } from './scenes/reward';
import { ShopScene } from './scenes/shop';
import { RestScene } from './scenes/rest';
import { EventScene } from './scenes/event';
import { GameOverScene } from './scenes/gameover';
import { CharacterSelectScene } from './scenes/characterSelect';

const { app, root } = await initApp();
const game = createGame(app, root);
if (import.meta.env.DEV) game.register('gallery', g => new GalleryScene(g));
game.register('combat', g => new CombatScene(g));
game.register('menu', g => new MenuScene(g));
game.register('map', g => new MapScene(g));
game.register('reward', g => new RewardScene(g));
game.register('shop', g => new ShopScene(g));
game.register('rest', g => new RestScene(g));
game.register('event', g => new EventScene(g));
game.register('gameover', g => new GameOverScene(g));
game.register('characterSelect', g => new CharacterSelectScene(g));

// 入口：主菜单
game.goto('menu');

// 开发调试句柄（生产构建时移除）
if (import.meta.env.DEV) (globalThis as { __game?: unknown }).__game = { app, root, game };
