import fs from "fs/promises";
import path from "path";
import { hashText } from "./hashText"
import { ResponseSaveConfig } from "./parseResponseSaveConfig"
import { mkdirSync } from "./utils";
import { fileExists } from "./fileExists";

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
      const { directory, fileName } = getMetaFileInfo(config.directory, config.mode, request);
      const metaFilePath = path.join(directory, fileName);
      const metaFileExist = await fileExists(metaFilePath);
      if (!metaFileExist) {
        return null;
      }

      const fileContent = JSON.parse(await fs.readFile(metaFilePath, { encoding: "utf-8" })) as {
        resStatus: number
        resHeaders: Record<string, string>
        resBody: string
      };
      const responseFileExist = await fileExists(fileContent.resBody);
      if (!responseFileExist) {
        return null;
      }
      const responseBody = await fs.readFile(fileContent.resBody);

      delete fileContent.resHeaders["content-length"];
      delete fileContent.resHeaders["connection"];
      fileContent.resHeaders["x-save-mock-mock"] = metaFilePath; // "1";

      return {
        statusCode: fileContent.resStatus,
        responseHeaders: fileContent.resHeaders,
        responseBody: responseBody,
      };
    }
  };
  return mockService;
}

function getMetaFileInfo(baseDir: string, mode: "hash" | "path", request: MockSaveResponse["request"]) {
  if (mode === "hash") {
    const requestKey: string[] = [request.method || "GET", request.fullUrl];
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
