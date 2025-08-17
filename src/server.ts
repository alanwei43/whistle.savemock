import { getResponseMockService } from "./library/getResponseMockService";
import { parseResponseSaveConfig } from "./library/parseResponseSaveConfig";

export default (server: Whistle.PluginServer, options: Whistle.PluginOptions) => {
  // handle http request
  server.on('request', (req: Whistle.PluginServerRequest, res: Whistle.PluginServerResponse) => {
    // do something
    const ruleValue = req.originalReq.ruleValue;
    const config = parseResponseSaveConfig(ruleValue);
    if (!config || !config.directory) {
      req.passThrough();
      return;
    }
    if (config.operator && config.operator !== "mock") {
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
        // req.headers["x-save-mock-response"] = "true";
        req.headers["x-save-mock-mock"] = response.responseHeaders["x-save-mock-mock"];
        res.writeHead(response.statusCode, response.responseHeaders);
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
