

# PageSnap

一键截取网页全页，专为 AI 对话场景设计。将任意可滚动网页保存为单张 PNG 长图。

![PageSnap](f9d3d7981a4d5828514fa5abb22c111a.png)

## 功能

- **截取全页** — 将整页截取为一张完整长图
- **输出模式** — 支持复制到剪贴板或直接下载
- **截取中控制** — 截取过程中可随时"结束"（保存已截部分）或"取消"（丢弃返回）
- **键盘快捷键** — `Ctrl+Shift+S`（Windows）/ `Cmd+Shift+S`（Mac）
- **国际化** — 支持英文和简体中文

## 安装（开发者模式）

1. 在 Chrome 中打开 `chrome://extensions`
2. 开启右上角**开发者模式**
3. 点击**加载已解压的扩展程序** → 选择本项目文件夹
4. PageSnap 图标将出现在工具栏

## 使用

| 操作 | 方式 |
|------|------|
| 截取当前页面 | 点击图标 → Snap Full Page |
| 键盘快捷键 | `Ctrl+Shift+S` / `Cmd+Shift+S` |

## 项目结构

```
popup/          扩展弹窗界面 (320px)
background/     Service Worker — 截图编排与拼接
content/        内容脚本 — 页面驱动
lib/            图片拼接引擎 (OffscreenCanvas)
result/         截图预览与导出页面
icons/          扩展图标 (16/48/128px)
```

## 技术栈

- Chrome Extension Manifest V3
- 原生 JavaScript（无打包器）
- OffscreenCanvas 图像拼接
- Chrome Storage API 持久化
