import { Application, Container, TextureSource } from 'pixi.js';

export const VW = 1600;
export const VH = 900;

export async function initApp(): Promise<{ app: Application; root: Container }> {
  TextureSource.defaultOptions.scaleMode = 'nearest';
  const app = new Application();
  await app.init({ width: VW, height: VH, background: 0x0a0a12, antialias: false });
  document.body.appendChild(app.canvas);
  app.canvas.addEventListener('contextmenu', event => event.preventDefault());

  const root = new Container();
  app.stage.addChild(root);

  const resize = () => {
    const scale = Math.min(window.innerWidth / VW, window.innerHeight / VH);
    app.renderer.resize(Math.floor(VW * scale), Math.floor(VH * scale));
    root.scale.set(scale);
    app.canvas.style.marginTop = `${Math.max(0, (window.innerHeight - VH * scale) / 2)}px`;
  };
  window.addEventListener('resize', resize);
  resize();
  return { app, root };
}
