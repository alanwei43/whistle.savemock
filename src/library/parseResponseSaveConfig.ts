import YAML from "yaml";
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
export function parseResponseSaveConfig(config: string): ResponseSaveConfig | null {
  if (!config || config.length === 0) { return null; }
  if (PARSE_CACHES.has(config)) {
    return PARSE_CACHES.get(config);
  }
  if (PARSE_CACHES.size > 500) {
    PARSE_CACHES.clear();
  }
  let result: ResponseSaveConfig | null = null;
  try {
    if (isJson(config)) {
      result = JSON.parse(config);
    } else if (config.startsWith("save@")) {
      const directory = config.split("@")[1];
      result = {
        operator: "save",
        directory: directory,
        types: [],
        mode: "path",
      };
    } else if (config.startsWith("mock@")) {
      const directory = config.split("@")[1];
      result = {
        operator: "mock",
        directory: directory,
        mode: "path",
      };
    } else if (isYaml(config)) {
      result = YAML.parse(config) as ResponseSaveConfig;
    }
  } catch (ex) {
    console.warn("parse fail: ", config, ex);
  }
  PARSE_CACHES.set(config, result);
  return result;
}

const PARSE_CACHES = new Map<string, ResponseSaveConfig | null>();

export type ResponseSaveConfig = {
  operator: "save" | "mock";
  directory: string;
  types?: string[];
  mode: "hash" | "path"
}
