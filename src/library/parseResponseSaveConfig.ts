import YAML from "yaml";
import path from "path";
import { isJson, isYaml } from "./utils";

/**
 * literal: 
 * save@/data/mock
 * 
 * JSON:
 * { operator: "save", directory: "/data/mock", types: ["json", "html"] }
 * 
 * YAML:
 * operator: save
 * directory: /data/mock
 * types:
 *   - json
 *   - html
 */
export function parseResponseSaveConfig(rules: string): SaveMockConfiguration | null {
  if (!rules || rules.length === 0) { return null; }
  if (PARSE_CACHES.has(rules)) {
    return PARSE_CACHES.get(rules);
  }
  if (PARSE_CACHES.size > 500) {
    PARSE_CACHES.clear();
  }
  let result: Partial<SaveMockConfiguration> | null = null;
  try {
    const [, mode, directory] = /^(auto|save|mock)@(.+)/.exec(rules) || [];
    if (mode && directory) {
      // auto@/data/mock
      result = {
        mode: mode as SaveMockConfiguration["mode"],
        directory: directory,
      };
    } else if (rules.indexOf("\n") === -1 && path.isAbsolute(rules)) {
      // 只有一行，而且是绝对路径
      result = {
        mode: "auto",
        directory: rules,
      };
    } else if (isJson(rules)) {
      result = JSON.parse(rules);
    } else if (isYaml(rules)) {
      result = YAML.parse(rules) as SaveMockConfiguration;
    }
  } catch (ex) {
    console.warn("parse fail: ", rules, ex);
  }
  if (!result.mode) {
    result.mode = "auto";
  }
  if (!result.directory || !path.isAbsolute(result.directory)) {
    console.warn(`directory(${result.directory}) must be absolute path`);
    return null;
  }
  if (!result.types) {
    result.types = ["json", "js", "css", "javascript", "text"];
  }
  if (!result.storage) {
    result.storage = "path";
  }
  if (!result.responseHeaders) {
    result.responseHeaders = "^(access-|x-)|^(cache-control|content-type)$";
  }

  PARSE_CACHES.set(rules, result as SaveMockConfiguration);
  return result as SaveMockConfiguration;
}

const PARSE_CACHES = new Map<string, SaveMockConfiguration | null>();

export type SaveMockConfiguration = {
  /**
   * 设置工作模式
   * 
   * * `auto` 表示自动模式，如果存在mock数据，则返回mock数据，不存在则保存数据
   * * `save` 仅抓取保存数据，不进行mock响应
   * * `mock` 仅mock返回本地数据，不抓取保存响应
   */
  mode: "auto" | "save" | "mock"
  /**
   * 抓取的数据要保存在哪个目录下，仅支持绝对路径，且目前必须存在
   */
  directory: string
  /**
   * 哪些响应类型(Content-Type)数据会被保存
   * * `string[]` 响应`Content-Type` 包含的类型会被保存, 比如 ["json", "js", "css"]
   * * `string` 如果值是字符串，表示进行正则匹配，满足该正则表达式的 Content-Type 会被保存, 比如 "(json|js)"
   */
  types: string[] | string
  /**
   * 抓取保存数据存在到本地目录时，文件存放方式
   * * `hash` 本地文件保存时，以 `hash` 名的方式进行保存，hash是由 HTTP Method, Full URL 计算得到
   * * `path` 本地文件按照URL的层级以目录的形式存放
   */
  storage: "hash" | "path"
  /**
   * 用来设置返回mock数据时，哪些响应头会被输出
   * * `string[]` 会被输出的完整响应头名称，比如 ["content-type"]
   * * `string` 如果值是字符串，表示进行正则匹配，符合条件的响应头会被输出
   */
  responseHeaders: string[] | string
}
