import vm from 'vm';

const GLOBAL_VARS = [
  'process',
  'Buffer',
  'clearImmediate',
  'clearInterval',
  'clearTimeout',
  'setImmediate',
  'setInterval',
  'setTimeout',
  'console',
  'module',
  'require',
];
const TIMEOUT = 600;
const VM_OPTIONS = {
  displayErrors: false,
  timeout: TIMEOUT,
};
let CONTEXT = vm.createContext();

setInterval(() => {
  CONTEXT = vm.createContext();
}, 30000);

function getScript(code: string, name: string) {
  code = code && code.trim();
  if (!code) {
    return;
  }
  code = `const d = require('domain').create();
          d.on('error', console.error);
          d.run(() => {
            ${code}
          });`;
  try {
    return new vm.Script(`(function(){\n${code}\n})()`, { filename: name });
  } catch (err) {
    console.error(err);
  }
};

export function execScript(code: string) {
  if (!code) {
    return {};
  }
  if (code.toLowerCase().endsWith(".js")) {
    delete require.cache[require.resolve(code)];
    return require(code);
  }

  const script = getScript(code, "test");
  GLOBAL_VARS.forEach((key) => {
    // @ts-ignore
    CONTEXT[key] = global[key];
  });
  CONTEXT.require = require;
  CONTEXT.process = process;
  CONTEXT.exports = {};
  CONTEXT.module = { exports: CONTEXT.exports };
  try {
    script.runInContext(CONTEXT, VM_OPTIONS);
    return CONTEXT.module.exports || {};
  } catch (err) {
    console.error(err);
  } finally {
    Object.keys(CONTEXT).forEach((key) => {
      if (GLOBAL_VARS.indexOf(key) === -1) {
        delete CONTEXT[key];
      }
    });
  }
  return {};
};

