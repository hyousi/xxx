import { createClient } from "webdav";

const config = {
  url: process.env.WEBDAV_URL || "",
  username: process.env.WEBDAV_USERNAME || "",
  password: process.env.WEBDAV_PASSWORD || "",
};

const client = createClient(config.url, {
  username: config.username,
  password: config.password,
});

try {
  await client.exists("/");
  console.log("\n📡 WebDAV 连接信息:");
  console.log(`  服务器 URL: ${config.url}`);
  console.log(`  用户名: ${config.username}`);
  console.log(`  连接状态: ✓ 成功\n`);
} catch (error: any) {
  console.error("\n❌ WebDAV 连接失败:");
  console.error(`  错误: ${error.message}`);
  throw error;
}

const items = await client.getDirectoryContents("/");

console.log(`\n✓ 成功列出根目录，找到 ${items.length} 个项目:`);
items.forEach((item: any) => {
  const type = item.type === "directory" ? "📁" : "📄";
  const size =
    item.type === "file" && item.size ? ` (${formatSize(item.size)})` : "";
  const date = item.lastmod
    ? ` - ${new Date(item.lastmod).toLocaleString()}`
    : "";
  console.log(`  ${type} ${item.basename}${size}${date}`);
});

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}
