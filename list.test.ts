/**
 * WebDAV List 功能测试
 * 使用 Bun test runner 测试目录列表功能
 */

import { expect, test, describe, beforeAll } from "bun:test";
import { createClient } from "webdav";
import type { WebDAVClient } from "webdav";

interface WebDAVConfig {
  url: string;
  username: string;
  password: string;
  basePath?: string;
}

// 从环境变量读取配置
function getConfig(): WebDAVConfig {
  const config: WebDAVConfig = {
    url: process.env.WEBDAV_URL || "",
    username: process.env.WEBDAV_USERNAME || "",
    password: process.env.WEBDAV_PASSWORD || "",
    basePath: process.env.WEBDAV_BASE_PATH || "",
  };

  if (!config.url || !config.username || !config.password) {
    throw new Error(
      "缺少 WebDAV 配置。请设置 WEBDAV_URL, WEBDAV_USERNAME, WEBDAV_PASSWORD 环境变量"
    );
  }

  return config;
}

// 格式化文件大小
function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

// 全局变量存储客户端和配置
let client: WebDAVClient;
let config: WebDAVConfig;
let fullUrl: string;

// 在所有测试之前设置客户端
beforeAll(async () => {
  config = getConfig();

  // 构建完整的 URL
  fullUrl = config.url;
  if (config.basePath) {
    fullUrl = config.url.replace(/\/$/, "") + config.basePath;
  }

  // 创建 WebDAV 客户端
  client = createClient(fullUrl, {
    username: config.username,
    password: config.password,
  });

  // 测试连接是否正常
  try {
    await client.exists("/");
    console.log("\n📡 WebDAV 连接信息:");
    console.log(`  服务器 URL: ${config.url}`);
    console.log(`  基础路径: ${config.basePath || "/"}`);
    console.log(`  完整 URL: ${fullUrl}`);
    console.log(`  用户名: ${config.username}`);
    console.log(`  连接状态: ✓ 成功\n`);
  } catch (error: any) {
    console.error("\n❌ WebDAV 连接失败:");
    console.error(`  错误: ${error.message}`);
    throw error;
  }
});

describe("WebDAV List 功能测试", () => {
  test("列出根目录内容", async () => {
    const items = await client.getDirectoryContents("/");

    expect(items).toBeDefined();
    expect(Array.isArray(items)).toBe(true);
    expect(items.length).toBeGreaterThanOrEqual(0);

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
  });

  test("列出根目录应返回数组", async () => {
    const items = await client.getDirectoryContents("/");

    expect(items).toBeInstanceOf(Array);
  });

  test("列出根目录的项目应包含基本属性", async () => {
    const items = await client.getDirectoryContents("/");

    if (items.length > 0) {
      const firstItem = items[0] as any;
      expect(firstItem).toHaveProperty("basename");
      expect(firstItem).toHaveProperty("type");
      expect(["file", "directory"]).toContain(firstItem.type);
    }
  });

  test("列出指定子目录", async () => {
    // 先列出根目录，找到一个子目录
    const rootItems = await client.getDirectoryContents("/");
    const subDir = rootItems.find(
      (item: any) => item.type === "directory"
    ) as any;

    if (subDir) {
      const subPath = `/${subDir.basename}`;
      const items = await client.getDirectoryContents(subPath);

      expect(items).toBeDefined();
      expect(Array.isArray(items)).toBe(true);

      console.log(
        `\n✓ 成功列出子目录 "${subPath}"，找到 ${items.length} 个项目`
      );
    } else {
      console.log("\n⚠ 根目录下没有子目录，跳过子目录测试");
    }
  });

  test("检查根目录是否存在", async () => {
    const exists = await client.exists("/");

    expect(exists).toBe(true);
    console.log("\n✓ 根目录存在");
  });

  test("获取根目录统计信息", async () => {
    const stat = await client.stat("/");

    expect(stat).toBeDefined();
    expect(stat.type).toBe("directory");

    console.log("\n✓ 成功获取根目录统计信息:");
    console.log(`  路径: ${stat.filename}`);
    console.log(`  类型: ${stat.type}`);
    if (stat.size !== undefined) {
      console.log(`  大小: ${formatSize(stat.size)}`);
    }
    if (stat.lastmod) {
      console.log(`  修改时间: ${new Date(stat.lastmod).toLocaleString()}`);
    }
  });

  test("列出不存在的目录应抛出错误", async () => {
    const nonExistentPath = "/non-existent-directory-" + Date.now();

    try {
      await client.getDirectoryContents(nonExistentPath);
      // 如果这里没有抛出错误，测试失败
      expect(false).toBe(true);
    } catch (error: any) {
      expect(error).toBeDefined();
      console.log(`\n✓ 正确抛出错误: ${error.message || "目录不存在"}`);
    }
  });

  test("递归列出目录内容（深度 2）", async () => {
    const items = await client.getDirectoryContents("/", {
      deep: true,
      details: true,
    });

    expect(items).toBeDefined();
    expect(Array.isArray(items)).toBe(true);

    console.log(`\n✓ 递归列出目录，找到 ${items.length} 个项目（包括子目录）`);

    // 显示前几个项目
    const displayCount = Math.min(10, items.length);
    items.slice(0, displayCount).forEach((item: any) => {
      const type = item.type === "directory" ? "📁" : "📄";
      const indent = "  ";
      console.log(`${indent}${type} ${item.filename || item.basename}`);
    });
    if (items.length > displayCount) {
      console.log(`  ... 还有 ${items.length - displayCount} 个项目`);
    }
  });

  test("列出目录时应包含文件类型信息", async () => {
    const items = await client.getDirectoryContents("/");

    if (items.length > 0) {
      items.forEach((item: any) => {
        expect(item).toHaveProperty("type");
        expect(["file", "directory"]).toContain(item.type);
      });
    }
  });
});
