import { Container, Graphics, Text } from 'pixi.js';
import { VW, VH } from '../engine/app';
import { PAL } from '../art/palette';

export interface ConfirmOverlayOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

export function confirmOverlay(options: ConfirmOverlayOptions): Container {
  const root = new Container();
  root.eventMode = 'static';
  root.hitArea = { contains: (x: number, y: number) => x >= 0 && y >= 0 && x <= VW && y <= VH };
  const dim = new Graphics().rect(0, 0, VW, VH).fill({ color: PAL.black, alpha: 0.72 });
  dim.eventMode = 'static';
  const panel = new Graphics().roundRect(VW / 2 - 300, VH / 2 - 170, 600, 340, 16)
    .fill(PAL.bgMid).stroke({ width: 4, color: PAL.gold2 });
  panel.eventMode = 'static';
  const title = new Text({ text: options.title, style: { fontSize: 34, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.gold3 } });
  title.anchor.set(0.5); title.position.set(VW / 2, VH / 2 - 105);
  const message = new Text({ text: options.message, style: { fontSize: 22, fontFamily: 'sans-serif', fill: PAL.white, align: 'center', wordWrap: true, wordWrapWidth: 500 } });
  message.anchor.set(0.5); message.position.set(VW / 2, VH / 2 - 15);
  const button = (x: number, label: string, danger: boolean, action: () => void): Container => {
    const c = new Container(); c.position.set(x, VH / 2 + 105); c.eventMode = 'static'; c.cursor = 'pointer';
    const bg = new Graphics().roundRect(-120, -28, 240, 56, 8).fill(danger ? PAL.red1 : PAL.stone2).stroke({ width: 3, color: danger ? PAL.red2 : PAL.silver });
    const t = new Text({ text: label, style: { fontSize: 22, fontFamily: 'sans-serif', fontWeight: 'bold', fill: PAL.white } }); t.anchor.set(0.5);
    c.addChild(bg, t); c.on('pointertap', ev => { ev.stopPropagation(); action(); }); return c;
  };
  const cancel = (): void => { options.onCancel?.(); root.destroy({ children: true }); };
  const confirm = (): void => { options.onConfirm(); root.destroy({ children: true }); };
  dim.on('pointertap', cancel); panel.on('pointertap', ev => ev.stopPropagation());
  root.addChild(dim, panel, title, message,
    button(VW / 2 - 140, options.cancelLabel ?? '取消', false, cancel),
    button(VW / 2 + 140, options.confirmLabel ?? '确认', options.danger ?? false, confirm));
  return root;
}