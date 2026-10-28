// Minimal Node test harness for app TypeScript: requires the installed TypeScript dependency.
// It transpiles in memory and allows platform/API stand-ins without changing production files.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Test-only loader: execute the same small, platform-independent modules used by the app.
module.exports = function createLoader(root, overrides = {}) {
  const cache = new Map();
  function load(filename) {
    filename = path.resolve(root, filename);
    if (cache.has(filename)) return cache.get(filename).exports;
    // Cache before executing to model CommonJS identity and allow cyclic local imports.
    const module = { exports: {} };
    cache.set(filename, module);
    const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    // Explicit test overrides win; resolve app aliases/relative source locally and let Node
    // resolve ordinary packages. This is execution support, not a TypeScript type check.
    const localRequire = name => {
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (name.startsWith('@/') || name.startsWith('.')) {
        const base = name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : path.resolve(path.dirname(filename), name);
        const target = [base, base + '.ts', base + '.tsx', base + '.cjs'].find(file => fs.existsSync(file) && fs.statSync(file).isFile());
        if (target) return target.endsWith('.cjs') ? require(target) : load(target);
      }
      return require(name);
    };
    new Function('exports', 'module', 'require', source)(module.exports, module, localRequire);
    return module.exports;
  }
  return load;
};
