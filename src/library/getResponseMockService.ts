import fs from "fs/promises";
import path from "path";
import { hashText } from "./hashText"
import { ResponseSaveConfig } from "./parseResponseSaveConfig"
import { mkdirSync } from "./utils";

type MockService = {
  save: (data: MockSaveResponse) => Promise<{ key: string, location: string }>
  read: (key: MockSaveResponse["request"]) => Promise<MockSaveResponse | null>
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

export function getResponseMockService(config: ResponseSaveConfig): MockService {
  const mockService: MockService = {
    save: async (data: MockSaveResponse) => {
      const meta = getMetaFileInfo(config.directory, config.mode, data.request);

      const contentType = ((data.response.headers || {})["content-type"] || "").split(";")[0].toLowerCase();
      if (config.types && config.types.length > 0) {
        const found = config.types.filter(type => contentType.includes(type));
        if (found.length === 0) {
          return;
        }
      }

      const extName = CONTENT_TYPE_FILE_EXT_MAP[contentType] || "binary";
      const bodyRawFile = path.join(meta.directory, meta.fileName + ".raw." + extName);
      const responseMetaFile = path.join(meta.directory, meta.fileName);
      fs.writeFile(responseMetaFile, JSON.stringify({
        method: data.request.method,
        url: data.request.fullUrl,
        reqBody: data.request.body,
        reqHeaders: data.request.headers,
        resStatus: data.response.statusCode,
        resHeaders: data.response.headers,
        resBody: bodyRawFile,
      }), { encoding: "utf-8" });
      fs.writeFile(bodyRawFile, data.response.body || "", { "encoding": "utf-8" });
      return {
        key: responseMetaFile,
        location: bodyRawFile,
      }
    },
    read: async (request) => {
      return null;
    }
  };
  return mockService;
}

function getMetaFileInfo(baseDir: string, mode: "hash" | "path", request: MockSaveResponse["request"]) {
  if (mode === "hash") {
    const requestKey: string[] = [request.method || "GET", request.fullUrl];
    if (request.body) {
      requestKey.push(request.body);
    }
    const id = hashText(requestKey.join(":"));
    return {
      directory: baseDir,
      fileName: id + ".meta.json"
    };
  }
  const url = new URL(request.fullUrl);
  const directory = path.join(baseDir, url.host, url.pathname, encodeURIComponent(url.search))
  mkdirSync(directory);

  return {
    directory: directory,
    fileName: "meta.json",
  };
}

const CONTENT_TYPE_FILE_EXT_MAP: Record<string, string> = {
  "application/json": "json",
  "text/html": "html",
  "application/javascript": "js",
  "text/css": "css",
}
