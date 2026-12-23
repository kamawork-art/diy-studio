import { getRequestListener } from "@hono/node-server";
import { createApp } from "../src/app.js";

// Vercel 進入點。@hono/node-server 2.x 已沒有 "/vercel" 這個入口，改用 getRequestListener。
export const config = { maxDuration: 300 };
const { web } = createApp(process.env);
export default getRequestListener(web.fetch);
