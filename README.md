# Hexancer · 太空漫游记

站点 https://hexancer.github.io/ 使用 Astro 和 GitHub Pages。

## 发布文章

在 `_posts/` 中新增 `YYYY-MM-DD-英文短名.md`。日期按北京时间计算，短名在整个博客中需要唯一，决定文章链接。示例文件 `2026-12-12-first-issue.md` 对应 `/posts/first-issue/`。

```md
---
title: 标题
description: 一句话简介
categories: [开发]
tags: [随笔, 技术]
---

这里写正文。
```

提交至 main 后，GitHub Actions 自动构建。未来日期的文章要等到当天或之后再次构建才会出现。可以在 Actions → Astro Pages 手动运行。草稿可加 `draft: true`，只从生成的网站中隐藏，公开仓库里的源文件仍可见。

## 本地预览

使用 Node.js 24，先运行 `npm ci`，再运行 `npm run dev`。用 `npm run build` 构建至 dist。页面位于 src/pages。Atom 地址为 /feed.xml。

## 主题

基于 [AstroPaper](https://github.com/satnaing/astro-paper/tree/217c4e3) 7.2.1 的中文适配版，保留现有 Markdown 路由、搜索、订阅和日期格式。授权见 AstroPaper-LICENSE.txt。当前布局是 Paper.astro，样式是 paper.css。替换 portrait.png 即可更换头像，首页用 Bayer 矩阵进行四色阶抖动。文章加上 `featured: true` 可列为精选。
