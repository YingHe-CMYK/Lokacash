# 现金流募资市场 · 2026-03-10 独立版

来源提交：`189899e6835d6fb3c97ab6d96f3fb12e968aaad6`。

保留该提交的 Market、constants、types 和页面全局样式。独立入口直接呈现市场列表，点击卡片进入详情，包含 Background、Financial Health、Rules 等原有内容。没有历史版本切换栏。

## 启动

```sh
npm install
npm run dev
```

打开 http://127.0.0.1:3011 。构建：`npm run build`。

## 范围

这是历史前端演示，使用原版 Mock 数据，不连接交易后端。原版跳转聊天的按钮依赖主应用事件，在独立版中不提供聊天功能。Tailwind CDN、Google Fonts 和历史图片需要联网；部分旧图片链接可能失效。本次没有重设计页面或修补历史业务逻辑。
