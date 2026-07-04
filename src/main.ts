import { Graphics, Text } from 'pixi.js';
import { initApp, VW, VH } from './engine/app';

const { root } = await initApp();
const g = new Graphics().rect(0, 0, VW, VH).fill(0x1a1a2e);
root.addChild(g);
root.addChild(new Text({ text: '像素尖塔', style: { fill: 0xffcc66, fontSize: 48 } }));
