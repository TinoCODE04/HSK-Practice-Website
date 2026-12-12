import { readFileSync, appendFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const file = new URL("../.env.local", import.meta.url);
let text;
try {
  text = readFileSync(file, "utf8");
} catch {
  throw new Error("请先启动项目本地 PostgreSQL，生成 .env.local。");
}
const lines = [];
if (!/^BETTER_AUTH_SECRET=.+/m.test(text))
  lines.push(`BETTER_AUTH_SECRET=${randomBytes(32).toString("hex")}`);
if (!/^BETTER_AUTH_URL=.+/m.test(text))
  lines.push("BETTER_AUTH_URL=http://127.0.0.1:3000");
if (lines.length)
  appendFileSync(file, `\n${lines.join("\n")}\n`, { mode: 0o600 });
console.log("本地认证配置已就绪；密钥未输出，已有环境变量未覆盖。");
