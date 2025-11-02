import fs from "fs/promises";
import path from "path";
import { hashText } from "./hashText"
import { SaveMockConfiguration } from "./parseResponseSaveConfig"
import { HEADER_SAVE_MOCK_FILE, mkdirSync } from "./utils";
import { fileExists } from "./fileExists";
import { sanitizeFileName } from "./sanitize-filename";

type MockService = {
  save: (data: MockSaveResponse) => Promise<{ key: string, location: string }>
  read: (key: MockSaveResponse["request"]) => Promise<{
    statusCode: number,
    responseHeaders: Record<string, string>,
    responseBody: Buffer,
  } | null>
}

export type MockSaveResponse = {
  request: {
    method: string
    fullUrl: string
    headers: Record<string, string>
    body: string | null
  }
  response: {
    statusCode: number
    headers: Record<string, string>
    body: Buffer
  }
}

function isMatch(match: string | string[], text: string) {
  if (Array.isArray(match)) {
    return match.some(type => text.includes(type));
  }
  if (typeof match === "string") {
    try {
      return new RegExp(match, "i").test(text);
    } catch (ex) {
      console.error(`[whistle.savemock] 不是有效的正则表达式: ${match}`);
    }
  }
  return false;
}

export function getResponseMockService(config: SaveMockConfiguration): MockService {
  const mockService: MockService = {
    save: async (data: MockSaveResponse) => {
      const meta = getMetaFileInfo(config.directory, config.storage, data.request);

      const contentType = ((data.response.headers || {})["content-type"] || "").toLowerCase();
      if (!isMatch(config.types, contentType)) {
        return;
      }

      const extName = CONTENT_TYPE_FILE_EXT_MAP[contentType.split(";")[0]] || "binary";
      const bodyRawFile = path.join(meta.info.dir, meta.info.name + ".resp." + extName);
      fs.writeFile(meta.path, JSON.stringify({
        method: data.request.method,
        url: data.request.fullUrl,
        reqBody: data.request.body,
        reqHeaders: data.request.headers,
        resStatus: data.response.statusCode,
        resHeaders: data.response.headers,
        resBody: bodyRawFile,
      }, null, "  "), { encoding: "utf-8" });
      fs.writeFile(bodyRawFile, data.response.body || "", { "encoding": "utf-8" });
      return {
        key: meta.path,
        location: bodyRawFile,
      }
    },
    read: async (request) => {
      const meta = getMetaFileInfo(config.directory, config.storage, request);
      const metaFileExist = await fileExists(meta.path);
      if (!metaFileExist) {
        return null;
      }

      const fileContent = JSON.parse(await fs.readFile(meta.path, { encoding: "utf-8" })) as {
        resStatus: number
        resHeaders: Record<string, string>
        resBody: string
      };
      const responseFileExist = await fileExists(fileContent.resBody);
      if (!responseFileExist) {
        return null;
      }
      const responseBody = await fs.readFile(fileContent.resBody);

      const responseHeaders = fileContent.resHeaders || {};
      const outputHeaders = Object.keys(responseHeaders)
        .map(key => ({
          key: key,
          value: responseHeaders[key],
        }))
        .filter(kv => isMatch(config.responseHeaders, kv.key))
        .reduce<Record<string, string>>((prev, next) => {
          prev[next.key] = next.value;
          return prev;
        }, {})

      outputHeaders[HEADER_SAVE_MOCK_FILE] = fileContent.resBody;

      return {
        statusCode: fileContent.resStatus,
        responseHeaders: outputHeaders,
        responseBody: responseBody,
      };
    }
  };
  return mockService;
}

function getMetaFileInfo(baseDir: string, mode: "hash" | "path", request: MockSaveResponse["request"]) {
  const metaFileExt = ".json";
  if (mode === "hash") {
    const requestKey: string[] = [request.method || "GET", request.fullUrl];
    const id = hashText(requestKey.join(":"));
    const metaFullPath = path.join(baseDir, id + "meta" + metaFileExt);
    return {
      path: metaFullPath,
      info: path.parse(metaFullPath)
    };
  }
  const url = new URL(request.fullUrl);
  const directory = path.join(baseDir, url.host, url.pathname);
  mkdirSync(directory);

  const search = url.search ? url.search.substring(1) : "";
  const metaFileName = [sanitizeFileName(search, { replacement: "" }) || "", "meta"]
    .filter(data => !!data)
    .join(".");
  const fullPath = path.join(directory, metaFileName + metaFileExt);
  return {
    path: fullPath,
    info: path.parse(fullPath),
  };
}

const CONTENT_TYPE_FILE_EXT_MAP: Record<string, string> = {
  "application/json": "json",
  "text/html": "html",
  "application/javascript": "js",
  "text/css": "css",
}
