// Hono 轉接：const L = createLayout(設定); L.mount(app); return L.render(c, { title, area, ... })。唯一相依：hono。
import type { Context, Hono } from 'hono';
import { page, type LayoutConfig, type PageOptions } from './core.js';
import { LAYOUT_JS } from './client.js';

export function createLayout(cfg: LayoutConfig) {
  return {
    cfg,
    /** 整頁 HTML 字串 */
    html: (o: PageOptions) => page(cfg, o),
    /** 回整頁（自己加了 <!doctype html>，Hono 的 c.html 不會加） */
    render: (c: Context, o: PageOptions, status: 200 | 400 | 403 | 404 | 500 = 200) => c.html(page(cfg, o), status),
    /** 掛上 /kama-layout.js（外框的小腳本） */
    mount(app: Hono<any>, path = '/kama-layout.js') {
      app.get(path, (c) => c.body(LAYOUT_JS, 200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=3600' }));
    },
  };
}
