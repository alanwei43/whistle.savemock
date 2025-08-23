import { getResponseMockService } from "./library/getResponseMockService";
import { parseResponseSaveConfig } from "./library/parseResponseSaveConfig";
import { HEADER_SAVE_MOCK_FILE } from "./library/utils";

export default (server: Whistle.PluginServer, options: Whistle.PluginOptions) => {
  server.on('request', (req: Whistle.PluginServerRequest, res: Whistle.PluginServerResponse) => {
    const ruleValue = req.originalReq.ruleValue;
    const config = parseResponseSaveConfig(ruleValue);
    if (!config || config.mode === "save") {
      req.passThrough();
      return;
    }

    const mockService = getResponseMockService(config);
    mockService.read({
      method: req.originalReq.method || "GET",
      fullUrl: req.originalReq.fullUrl,
      headers: req.originalReq.headers as Record<string, string>,
      body: null,
    }).then((response) => {
      if (response) {
        const headers = response.responseHeaders || {};
        req.headers[HEADER_SAVE_MOCK_FILE] = headers[HEADER_SAVE_MOCK_FILE];

        delete headers["content-length"];
        res.writeHead(response.statusCode, {
          ...headers,
        });
        res.end(response.responseBody, "utf-8");
      } else {
        req.passThrough();
      }
    });
  });

  // handle websocket request
  server.on('upgrade', (req: Whistle.PluginServerRequest, socket: Whistle.PluginServerSocket) => {
    // do something
    req.passThrough();
  });

  // handle tunnel request
  server.on('connect', (req: Whistle.PluginServerRequest, socket: Whistle.PluginServerSocket) => {
    // do something
    req.passThrough();
  });
};
