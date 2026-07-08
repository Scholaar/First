import { initApp } from './engine/app';
import { createGame } from './engine/scene';
import { GalleryScene } from './scenes/gallery';

const { app, root } = await initApp();
const game = createGame(app, root);
game.register('gallery', g => new GalleryScene(g));
game.goto('gallery');

// 开发调试句柄（供浏览器控制台/自动化检查用）
(globalThis as { __game?: unknown }).__game = { app, root, game };
