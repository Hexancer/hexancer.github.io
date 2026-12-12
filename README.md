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

使用 Node.js 24，先运行 `npm ci`，再运行 `npm run dev`。用 `npm run build` 构建至 dist。站点共用模板是 Shell.astro，页面位于 src/pages，样式位于 comic.css。Atom 地址为 /feed.xml。
