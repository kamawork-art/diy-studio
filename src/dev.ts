// 本機測試：npm run dev（要先有 PostgreSQL，DATABASE_URL 指過去）
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { createApp } from "./app.js";

const { web } = createApp(process.env);
const root = new Hono();
root.use("/*", serveStatic({ root: "./public" }));
root.route("/", web);
const port = Number(process.env.PORT ?? 3000);
serve({ fetch: root.fetch, port });
console.log(`DIY 工作室本機網址 http://localhost:${port}`);
