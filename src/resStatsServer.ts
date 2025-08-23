import { parseResponseSaveConfig } from "./library/parseResponseSaveConfig";
import { getResponseMockService, MockSaveResponse } from "./library/getResponseMockService";
import { HEADER_SAVE_MOCK_FILE } from "./library/utils";

/**
 * 如果获取请求的响应状态码、响应头、响应内容等信息，而不对请求做任何操作，可以用 resStatsServer。
 */
export default (server: Whistle.PluginServer, options: Whistle.PluginOptions) => {
  server.on('request', (req: Whistle.PluginRequest) => {
    const { originalReq, originalRes } = req;
    const isFromMock = !!originalReq.headers[HEADER_SAVE_MOCK_FILE];
    if (isFromMock) {
      return;
    }
    const rules = (originalReq.ruleValue || '').trim();
    const config = parseResponseSaveConfig(rules);
    if (!config) {
      return;
    }
    if (config.mode === "mock") {
      return;
    }
    if (!config.directory) {
      console.warn("config.directory is required");
      return;
    }
    
    req.getSession((reqSession) => {
      if (!reqSession) {
        return;
      }
      if (!reqSession.res.base64) {
        return;
      }

      const mock = getResponseMockService(config);
      const data: MockSaveResponse = {
        request: {
          method: reqSession.req.method || "GET",
          fullUrl: req.fullUrl,
          headers: req.headers as Record<string, string>,
          body: reqSession.req.body || null
        },
        response: {
          statusCode: Number(reqSession.res.statusCode || 0),
          headers: reqSession.res.headers as Record<string, string>,
          body: Buffer.from(reqSession.res.base64, 'base64'),
        }
      };
      mock.save(data);
    });
  });
};
