import { handle } from "@hono/node-server/vercel";
import { createApp } from "../src/app.js";

export const config = { maxDuration: 300 };
const { web } = createApp(process.env);
export default handle(web);
