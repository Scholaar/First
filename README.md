# 像素尖塔 (Pixel Spire)

高分辨率像素风类杀戮尖塔卡牌 Roguelike，运行于浏览器。

## 运行

```bash
npm install
npm run dev      # 开发服务器 http://localhost:5173
npm run build    # 构建到 dist/
npm run preview  # 预览构建产物
npm test         # 运行单元测试
```

## 技术栈

Vite + TypeScript(strict) + PixiJS v8 (WebGL) + Vitest + WebAudio 合成音效

## 操作

- 鼠标拖拽卡牌到敌人身上出牌
- 自指向/全体卡牌向上拖曳打出
- 药水槽点击使用（需指向的药水再点敌人）
- 右键取消药水指向模式
- 弃牌堆点击可查看详情
- 地图界面点击发光节点前往下一层
