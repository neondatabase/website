// Parses the neonctl TypeScript source and emits `schema.json`: an
// authoritative description of every command, subcommand, option, alias,
// and choice list.
//
// We use this instead of parsing `neonctl … --help` output because yargs
// help has known bugs (`neonctl roles create --help` falls back to the
// parent's help; `vpc endpoint list --help` does the same). The source
// code is canonical.
//
// The source path is required — there is no default. The CLI lives in the
// neon-pkgs monorepo under packages/cli; clone it and point --src at that
// subdirectory (it must contain the CLI's package.json and src/commands):
//
//   git clone https://github.com/neondatabase/neon-pkgs ~/src/neon-pkgs
//   node scripts/docs-checks/neonctl/generate-schema.js --src ~/src/neon-pkgs/packages/cli
//
// Or via environment variable:
//
//   NEONCTL_SRC=~/src/neon-pkgs/packages/cli node scripts/docs-checks/neonctl/generate-schema.js
//
// Run this whenever you upgrade the neonctl pin. Commit `schema.json`.
// (`npm run cli-docs -- refresh` automates the clone/extract and points --src
// at packages/cli for you.)

const fs = require('fs');
const path = require('path');

const ts = require('typescript');

const DEFAULT_OUT = path.join(__dirname, 'schema.json');

// The registered command modules are derived from the imports in
// `src/commands/index.ts`, which is the single place neonctl wires its
// top-level commands. A hardcoded list here drifted silently when new
// commands shipped (psql, link, checkout, data-api, neon-auth, …).
function commandFilesFromIndex(commandsDir) {
  const sf = readSource(path.join(commandsDir, 'index.ts'));
  const files = [];
  sf.forEachChild((node) => {
    if (!ts.isImportDeclaration(node)) return;
    const spec = stringLiteralValue(node.moduleSpecifier);
    if (!spec || !spec.startsWith('./')) return;
    files.push(spec.replace(/^\.\//, '').replace(/\.js$/, '.ts'));
  });
  return files;
}

function readSource(file) {
  return ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
}

// Returns the string value of a (string-literal-ish) expression, or
// undefined if the expression isn't a resolvable literal.
function stringLiteralValue(node) {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  return undefined;
}

function arrayLiteralStrings(node, consts, seen = new Set()) {
  const keys = objectKeysCallStrings(node, consts);
  if (keys) return keys;
  if (!node || !ts.isArrayLiteralExpression(node)) return undefined;
  const out = [];
  for (const el of node.elements) {
    // `...OTHER` / `...(Object.keys(OBJ) as K[])`: logs.ts builds
    // LOG_SOURCE_CHOICES as `[...LOG_SOURCES, ...Object.keys(ALIASES)]`.
    if (ts.isSpreadElement(el)) {
      const inner = unwrapExpression(el.expression);
      const spread =
        objectKeysCallStrings(inner, consts) ??
        (inner &&
        ts.isIdentifier(inner) &&
        consts &&
        consts.has(inner.text) &&
        !seen.has(inner.text)
          ? arrayLiteralStrings(consts.get(inner.text), consts, new Set(seen).add(inner.text))
          : undefined);
      if (spread === undefined) return undefined;
      out.push(...spread);
      continue;
    }
    const v = stringLiteralValue(el) ?? enumMemberString(el, consts);
    // All-or-nothing: a partially resolved list (e.g. an enum member whose
    // enum isn't in `consts`) is worse than none — it would validate real
    // values as invalid choices.
    if (v === undefined) return undefined;
    out.push(v);
  }
  return out;
}

// True for any `Object.keys(x)` call. collectModuleConsts pools these
// before every const is known, so `const MODES = Object.keys(OPTS)` resolves
// later, when objectKeysCallStrings runs with the full `consts` map.
function isObjectKeysCall(node) {
  const e = unwrapExpression(node);
  return Boolean(
    e &&
    ts.isCallExpression(e) &&
    ts.isPropertyAccessExpression(e.expression) &&
    ts.isIdentifier(e.expression.expression) &&
    e.expression.expression.text === 'Object' &&
    e.expression.name.text === 'keys' &&
    e.arguments.length === 1
  );
}

// `Object.keys({ a: true, b: true })` → ['a', 'b']. logs.ts builds
// LOG_SOURCES this way so the build fails when the SDK gains a source the
// CLI doesn't offer. Only plain identifier or string-literal keys resolve.
// The argument can also name a module-level const object
// (`Object.keys(LOG_SOURCE_ALIASES)`), resolved through `consts`.
function objectKeysCallStrings(node, consts) {
  const e = unwrapExpression(node);
  if (
    !e ||
    !ts.isCallExpression(e) ||
    !ts.isPropertyAccessExpression(e.expression) ||
    !ts.isIdentifier(e.expression.expression) ||
    e.expression.expression.text !== 'Object' ||
    e.expression.name.text !== 'keys' ||
    e.arguments.length !== 1
  ) {
    return undefined;
  }
  let obj = unwrapExpression(e.arguments[0]);
  if (obj && ts.isIdentifier(obj) && consts && consts.has(obj.text)) {
    obj = unwrapExpression(consts.get(obj.text));
  }
  if (!obj || !ts.isObjectLiteralExpression(obj)) return undefined;
  const out = [];
  for (const p of obj.properties) {
    if (!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) return undefined;
    if (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) out.push(p.name.text);
    else return undefined;
  }
  return out;
}

// An integer literal argument, including a negative one (`-1` is a prefix
// unary expression, not a numeric literal, in the TypeScript AST).
function integerLiteralValue(node) {
  const e = unwrapExpression(node);
  if (!e) return undefined;
  if (ts.isNumericLiteral(e)) return Number(e.text);
  if (
    ts.isPrefixUnaryExpression(e) &&
    e.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(e.operand)
  ) {
    return -Number(e.operand.text);
  }
  return undefined;
}

// A string array an expression evaluates to: a module-level const array, or
// `.slice(start, end)` of one (so `${NO_SHARED.slice(0, -1).join(", ")}`
// resolves). Undefined if any step can't be resolved.
function resolveStringArray(node, consts) {
  const e = unwrapExpression(node);
  if (!e) return undefined;
  if (ts.isIdentifier(e)) {
    return consts && consts.has(e.text)
      ? arrayLiteralStrings(consts.get(e.text), consts)
      : undefined;
  }
  if (
    ts.isCallExpression(e) &&
    ts.isPropertyAccessExpression(e.expression) &&
    e.expression.name.text === 'slice'
  ) {
    const arr = resolveStringArray(e.expression.expression, consts);
    if (!arr) return undefined;
    const args = e.arguments.map(integerLiteralValue);
    if (args.some((a) => a === undefined)) return undefined;
    return arr.slice(...args);
  }
  return undefined;
}

// `Enum.Member` where `Enum` is a const object of string literals in
// `consts`, e.g. `NeonAuthOauthProviderId.Google` from utils/api_enums.ts.
function enumMemberString(node, consts) {
  const e = unwrapExpression(node);
  if (!consts || !e || !ts.isPropertyAccessExpression(e) || !ts.isIdentifier(e.expression)) {
    return undefined;
  }
  const container = unwrapExpression(consts.get(e.expression.text));
  if (!container || !ts.isObjectLiteralExpression(container)) return undefined;
  const prop = getProp(container, e.name.text);
  return prop && ts.isPropertyAssignment(prop) ? stringLiteralValue(prop.initializer) : undefined;
}

// Grab the property named `name` from an ObjectLiteralExpression.
function getProp(obj, name) {
  for (const p of obj.properties) {
    if (!ts.isPropertyAssignment(p) && !ts.isShorthandPropertyAssignment(p)) {
      continue;
    }
    let keyName;
    const key = p.name;
    if (ts.isIdentifier(key)) keyName = key.text;
    else if (ts.isStringLiteral(key)) keyName = key.text;
    if (keyName === name) return p;
  }
  return undefined;
}

// Unwrap `expr as const` / `expr satisfies T` / parenthesized wrappers
// down to the underlying expression.
function unwrapExpression(node) {
  let e = node;
  while (
    e &&
    (ts.isAsExpression(e) ||
      (ts.isSatisfiesExpression && ts.isSatisfiesExpression(e)) ||
      ts.isParenthesizedExpression(e))
  ) {
    e = e.expression;
  }
  return e;
}

// Builds a map of module-level `const name = { ... }` object literals
// (so spreads like `.options({ ...settingsFlags })` resolve),
// `const name = [ ... ]` string arrays (so `${REGIONS.join(', ')}`
// interpolations resolve), string/number literals (so a describe or
// default held in a const, like docs.ts's `SEARCH_DESCRIBE` and
// `default: DEFAULT_LIMIT`, resolves), and template literals (so a
// describe can interpolate one, like neon_auth.ts's `OWN_CREDENTIALS_NOTE`).
function collectModuleConsts(sf) {
  const consts = new Map();
  sf.forEachChild((node) => {
    if (!ts.isVariableStatement(node)) return;
    for (const decl of node.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue;
      const init = unwrapExpression(decl.initializer);
      if (
        init &&
        (ts.isObjectLiteralExpression(init) ||
          ts.isArrayLiteralExpression(init) ||
          ts.isNumericLiteral(init) ||
          ts.isTemplateExpression(init) ||
          isObjectKeysCall(init) ||
          stringLiteralValue(init) !== undefined)
      ) {
        consts.set(decl.name.text, init);
      }
    }
  });
  return consts;
}

// Builds a map of module-level `const name = (argv) => ...` / `const name =
// function (argv) {...}` builder functions, so a `.command('db', 'desc',
// dbBuilder)` that passes its builder as a bare identifier (rather than an
// inline arrow) can still be walked. `inspect db` is the only command that
// does this today, but the resolution is general.
function collectFunctionConsts(sf) {
  const fns = new Map();
  sf.forEachChild((node) => {
    if (!ts.isVariableStatement(node)) return;
    for (const decl of node.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name) || !decl.initializer) continue;
      const init = unwrapExpression(decl.initializer);
      if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
        fns.set(decl.name.text, init);
      }
    }
  });
  return fns;
}

// Resolves an expression to an option-spec ObjectLiteralExpression, if
// possible. Handles inline object literals and external references like
// `projectCreateRequest['project.name']` where the referenced const (e.g.
// from parameters.gen.ts) is present in `consts`.
function resolveSpecObject(expr, consts) {
  const e = unwrapExpression(expr);
  if (!e) return undefined;
  if (ts.isObjectLiteralExpression(e)) return e;
  // A bare const, e.g. docs.ts's `.positional('query', QUERY_POSITIONAL)`.
  if (ts.isIdentifier(e) && consts && consts.has(e.text)) {
    const c = unwrapExpression(consts.get(e.text));
    return c && ts.isObjectLiteralExpression(c) ? c : undefined;
  }
  if (
    ts.isElementAccessExpression(e) &&
    ts.isIdentifier(e.expression) &&
    consts &&
    consts.has(e.expression.text)
  ) {
    const container = consts.get(e.expression.text);
    if (!ts.isObjectLiteralExpression(container)) return undefined;
    const key = stringLiteralValue(e.argumentExpression);
    if (key === undefined) return undefined;
    const prop = getProp(container, key);
    if (prop && ts.isPropertyAssignment(prop)) {
      return resolveSpecObject(prop.initializer, consts);
    }
  }
  // Dot access into a resolvable const object, e.g. `envFlag.env` where
  // `envFlag = { env: { type, describe } }` is pooled in `consts`. Mirrors the
  // bracket-access branch above; needed because checkout.ts redefines its `env`
  // option as `{ ...envFlag.env, describe: envFlag.env.describe + '…' }`, so both
  // the inner spread and the describe concat resolve through this.
  if (
    ts.isPropertyAccessExpression(e) &&
    ts.isIdentifier(e.expression) &&
    consts &&
    consts.has(e.expression.text)
  ) {
    const container = consts.get(e.expression.text);
    if (!ts.isObjectLiteralExpression(container)) return undefined;
    const prop = getProp(container, e.name.text);
    if (prop && ts.isPropertyAssignment(prop)) {
      return resolveSpecObject(prop.initializer, consts);
    }
  }
  return undefined;
}

// Resolves an expression to a string: literal, or a property access into a
// resolvable spec object, e.g. `projectCreateRequest['project.name'].description`.
function resolveStringValue(expr, consts) {
  const e = unwrapExpression(expr);
  const direct = stringLiteralValue(e);
  if (direct !== undefined) return direct;
  if (!e) return undefined;
  // Bare identifier bound to a string literal — used to resolve factory-function
  // parameters (`windowOptions(defaultWindow)`) whose value was substituted into
  // `consts` as a string-literal node by resolveOptionsObject.
  if (ts.isIdentifier(e) && consts && consts.has(e.text)) {
    const node = consts.get(e.text);
    const bound = stringLiteralValue(node);
    if (bound !== undefined) return bound;
    // Number consts interpolated into a describe: `(1-${MAX_LIMIT})`.
    if (node && ts.isNumericLiteral(node)) return node.text;
    // A template-literal const interpolated into a describe.
    if (node && ts.isTemplateExpression(node)) return resolveStringValue(node, consts);
  }
  if (ts.isPropertyAccessExpression(e) && ts.isIdentifier(e.name)) {
    const target = resolveSpecObject(e.expression, consts);
    if (target) {
      const prop = getProp(target, e.name.text);
      if (prop && ts.isPropertyAssignment(prop)) {
        return resolveStringValue(prop.initializer, consts);
      }
    }
    return undefined;
  }
  // String concatenation: `req['key'].description + ' more text'`.
  if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = resolveStringValue(e.left, consts);
    const right = resolveStringValue(e.right, consts);
    if (left !== undefined && right !== undefined) return left + right;
    return undefined;
  }
  // `CONST_ARRAY.join(', ')` where CONST_ARRAY is a module-level string
  // array (REGIONS, SUPPORTED_OAUTH_PROVIDERS), or a `.slice()` of one
  // (`NO_SHARED.slice(0, -1).join(', ')`, neon_auth.ts at 9.5.0).
  if (
    ts.isCallExpression(e) &&
    ts.isPropertyAccessExpression(e.expression) &&
    e.expression.name.text === 'join'
  ) {
    const arr = resolveStringArray(e.expression.expression, consts);
    const sep = e.arguments.length ? stringLiteralValue(e.arguments[0]) : ',';
    if (arr && sep !== undefined) return arr.join(sep);
    return undefined;
  }
  // `CONST_ARRAY.at(-1)`: one element, counting from the end for negatives.
  if (
    ts.isCallExpression(e) &&
    ts.isPropertyAccessExpression(e.expression) &&
    e.expression.name.text === 'at' &&
    e.arguments.length === 1
  ) {
    const arr = resolveStringArray(e.expression.expression, consts);
    const index = integerLiteralValue(e.arguments[0]);
    if (arr && index !== undefined) return arr.at(index);
    return undefined;
  }
  // `getCliName()` resolves to the rendered binary name. The CLI defines it as
  // `basename(argv[1]) === 'neonctl' ? 'neonctl' : 'neon'`, i.e. "neon" for
  // every invocation these docs describe. Source switched several describes
  // from hardcoded strings to `${getCliName()} …` templates (neon-pkgs #361);
  // without this, those spans fail to resolve and the whole describe is dropped.
  if (
    ts.isCallExpression(e) &&
    ts.isIdentifier(e.expression) &&
    e.expression.text === 'getCliName' &&
    e.arguments.length === 0
  ) {
    return 'neon';
  }
  // Template literals: resolvable only if every `${...}` span resolves.
  if (ts.isTemplateExpression(e)) {
    let out = e.head.text;
    for (const span of e.templateSpans) {
      const v = resolveStringValue(span.expression, consts);
      if (v === undefined) return undefined;
      out += v + span.literal.text;
    }
    return out;
  }
  return undefined;
}

// Resolves a literal default value: string, number, boolean, or array of
// strings. Non-literal defaults (function calls, env lookups) come back as
// `{ text }` so doc generation can show the source expression. A bare
// identifier bound to a literal const (`default: DEFAULT_LIMIT`) resolves
// through `consts`.
function literalValue(expr, consts) {
  const e = unwrapExpression(expr);
  if (!e) return undefined;
  if (ts.isIdentifier(e) && consts && consts.has(e.text)) {
    const bound = literalValue(consts.get(e.text));
    if (bound && 'value' in bound) return bound;
  }
  const s = stringLiteralValue(e);
  if (s !== undefined) return { value: s };
  if (ts.isNumericLiteral(e)) return { value: Number(e.text) };
  if (e.kind === ts.SyntaxKind.TrueKeyword) return { value: true };
  if (e.kind === ts.SyntaxKind.FalseKeyword) return { value: false };
  if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.MinusOperator) {
    const inner = literalValue(e.operand);
    if (inner && typeof inner.value === 'number') return { value: -inner.value };
  }
  const arr = arrayLiteralStrings(e);
  if (arr) return { value: arr };
  try {
    return { text: e.getText().replace(/\s+/g, ' ') };
  } catch {
    return undefined;
  }
}

// Parses a single option-spec expression into `{ type, describe, default,
// choices, alias, required, hidden }`. Handles internal spreads
// (`{ ...req['key'], describe: 'override' }`) by merging the resolved
// spread first so explicit props win.
//
// LIMITATION: an option spec produced by a *factory call* rather than an
// object literal — e.g. `services: servicesOption({ ... })` in config.ts and
// env.ts, where servicesOption() lives in the non-command file
// neon_services.ts and composes its `describe` from a conditional plus an
// array filter/join — is not resolved. resolveSpecObject returns undefined
// and the option falls back to `{ type: 'unknown' }` (safe: validation just
// skips type/choices on it). Recovering type + describe correctly would need
// cross-file function resolution and static evaluation of the composed
// string, so those two flags are patched in overrides.json instead
// (config init --services, env pull --service). Contrast the `.options(...)`
// / spread positions, which resolveOptionsObject *does* resolve through a
// factory call.
function parseOptionSpec(expr, consts) {
  const obj = resolveSpecObject(expr, consts);
  if (!obj) return { type: 'unknown' };
  const spec = { type: 'unknown' };
  for (const p of obj.properties) {
    if (ts.isSpreadAssignment(p)) {
      const inherited = parseOptionSpec(p.expression, consts);
      for (const [k, v] of Object.entries(inherited)) {
        if (k === 'type' && v === 'unknown') continue;
        spec[k] = v;
      }
    }
  }
  const typeProp = getProp(obj, 'type');
  if (typeProp) {
    const t = stringLiteralValue(unwrapExpression(typeProp.initializer));
    if (t) spec.type = t;
  }
  const booleanProp = getProp(obj, 'boolean');
  if (booleanProp && booleanProp.initializer.kind === ts.SyntaxKind.TrueKeyword) {
    spec.type = 'boolean';
  }
  // yargs declares a repeatable option either as `type: 'array'` or as
  // `type: 'string', array: true`. Normalize the second form so both render as
  // "array" in the options table.
  const arrayProp = getProp(obj, 'array');
  if (arrayProp && arrayProp.initializer.kind === ts.SyntaxKind.TrueKeyword) {
    spec.type = 'array';
  }
  // yargs accepts `describe`, `description`, and `desc`; parameters.gen.ts
  // uses `description`.
  for (const key of ['describe', 'description', 'desc']) {
    const descProp = getProp(obj, key);
    if (descProp) {
      // A shorthand `{ describe }` (a factory parameter, like orgs.ts's
      // `roleOption(describe)`) has no initializer; its name is the identifier
      // to resolve against the bound parameters in `consts`.
      // Only a bound parameter counts: an unbound shorthand would otherwise
      // fall through to a same-named module const (every command file exports
      // `describe`) and silently take the command's describe.
      const shorthand = ts.isShorthandPropertyAssignment(descProp);
      const bound = consts && consts.get(BOUND_PARAMS);
      const valueNode = shorthand
        ? bound && bound.has(descProp.name.text)
          ? descProp.name
          : undefined
        : descProp.initializer;
      const d = valueNode ? resolveStringValue(valueNode, consts) : undefined;
      if (d !== undefined) spec.describe = d.trim();
      break;
    }
  }
  const demand = getProp(obj, 'demandOption');
  if (demand && demand.initializer.kind === ts.SyntaxKind.TrueKeyword) {
    spec.required = true;
  }
  const defaultProp = getProp(obj, 'default');
  if (defaultProp) {
    const d = literalValue(defaultProp.initializer, consts);
    if (d && 'value' in d) spec.default = d.value;
    else if (d && d.text) spec.defaultText = d.text;
  }
  const aliasProp = getProp(obj, 'alias');
  if (aliasProp) {
    const a = stringLiteralValue(aliasProp.initializer);
    if (a) spec.alias = a;
    else {
      const arr = arrayLiteralStrings(aliasProp.initializer);
      if (arr) spec.alias = arr;
    }
  }
  const choicesProp = getProp(obj, 'choices');
  if (choicesProp) {
    const init = unwrapExpression(choicesProp.initializer);
    let arr = arrayLiteralStrings(init, consts);
    if (!arr && init && ts.isIdentifier(init) && consts && consts.has(init.text)) {
      arr = arrayLiteralStrings(consts.get(init.text), consts);
    }
    if (arr) spec.choices = arr;
    // Object.values(Enum) — accept anything; we lose choice checking.
    // Leaving `choices` undefined disables choice validation for this
    // option, which is the safe fallback.
  }
  const hidden = getProp(obj, 'hidden');
  if (hidden && hidden.initializer.kind === ts.SyntaxKind.TrueKeyword) {
    spec.hidden = true;
  }
  return spec;
}

// Resolves an expression to an options ObjectLiteralExpression, if possible.
// Handles inline object literals, bare identifiers bound to a module-level
// object const (`.options(scopeOptions)`), and calls to a module-level factory
// arrow that returns an object literal (`...windowOptions("1h")`). For a
// factory call, the arrow's parameters are bound to the call's argument
// expressions in a child `consts` map so the returned object's templates
// (`Defaults to ${defaultWindow}`) resolve; the resolved map is returned
// alongside the object so callers can parse it with the right scope.
function resolveOptionsObject(expr, consts) {
  const e = unwrapExpression(expr);
  if (!e) return undefined;
  if (ts.isObjectLiteralExpression(e)) return { obj: e, consts };
  if (ts.isIdentifier(e) && consts && consts.has(e.text)) {
    const target = consts.get(e.text);
    if (target && ts.isObjectLiteralExpression(target)) return { obj: target, consts };
  }
  if (
    ts.isCallExpression(e) &&
    ts.isIdentifier(e.expression) &&
    consts &&
    consts.has(e.expression.text)
  ) {
    const fn = consts.get(e.expression.text);
    if (fn && (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) {
      const body = unwrapExpression(fn.body);
      if (body && ts.isObjectLiteralExpression(body)) {
        // Bind each parameter name to its call-site argument expression so
        // string interpolations inside the returned object resolve.
        const scoped = new Map(consts);
        const bound = new Set();
        fn.parameters.forEach((param, i) => {
          if (ts.isIdentifier(param.name) && e.arguments[i]) {
            scoped.set(param.name.text, unwrapExpression(e.arguments[i]));
            bound.add(param.name.text);
          }
        });
        scoped.set(BOUND_PARAMS, bound);
        return { obj: body, consts: scoped };
      }
    }
  }
  return undefined;
}

// Parse the argument to `.options({...})` into a map of
// `{ name: { type, describe, default, choices, alias, required } }`.
// `consts` resolves `...identifier` spreads and external spec references
// (parameters.gen.ts) to object literals.
function parseOptionsObject(obj, consts) {
  const out = {};
  for (const p of obj.properties) {
    if (ts.isSpreadAssignment(p)) {
      const resolved = resolveOptionsObject(p.expression, consts);
      if (resolved) {
        Object.assign(out, parseOptionsObject(resolved.obj, resolved.consts));
      }
      continue;
    }
    if (!ts.isPropertyAssignment(p)) continue;
    let optName;
    if (ts.isIdentifier(p.name)) optName = p.name.text;
    else if (ts.isStringLiteral(p.name)) optName = p.name.text;
    if (!optName) continue;
    out[optName] = parseOptionSpec(p.initializer, consts);
  }
  return out;
}

// Parses one positional token from a yargs command string into
// `{ name, required, variadic }`: `<id>` is required, `[branch]` optional,
// `[ips...]` optional and variadic. Names like `id|name` are kept verbatim.
// `.positional()` specs found by walkBuilder merge in describe/type/choices.
function parsePositionalToken(token) {
  const required = token.startsWith('<');
  let name = token.replace(/^[<[]/, '').replace(/[>\]]$/, '');
  const variadic = name.endsWith('...');
  if (variadic) name = name.slice(0, -3);
  const pos = { name };
  if (required) pos.required = true;
  if (variadic) pos.variadic = true;
  return pos;
}

// Given a `.command(...)` call, return { name, aliases, positionals,
// options, commands }. Handles both the positional form
// `.command('name', 'desc', builderFn, handlerFn)` and the object form
// `.command({ command, aliases, builder, handler })`.
function parseCommandCall(callArgs, consts) {
  if (callArgs.length === 0) return null;
  const first = callArgs[0];

  let commandString;
  let aliases;
  let builderNode;
  let describe;
  if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
    commandString = first.text;
    // Second arg is the description; third is the builder function.
    describe = resolveStringValue(callArgs[1], consts);
    builderNode = callArgs[2];
  } else if (ts.isArrayLiteralExpression(first)) {
    // Array form: `.command([name, ...aliases], desc, builder, handler)`.
    // The first element is the command (may carry positionals, e.g.
    // `'register <domain>'`); the rest are aliases.
    const arr = arrayLiteralStrings(first);
    if (arr && arr.length) {
      commandString = arr[0];
      aliases = arr.slice(1);
    }
    describe = resolveStringValue(callArgs[1], consts);
    builderNode = callArgs[2];
  } else if (ts.isObjectLiteralExpression(first)) {
    const cmdProp = getProp(first, 'command');
    if (cmdProp) commandString = stringLiteralValue(cmdProp.initializer);
    const aliasesProp = getProp(first, 'aliases');
    if (aliasesProp) aliases = arrayLiteralStrings(aliasesProp.initializer);
    for (const key of ['describe', 'description']) {
      const descProp = getProp(first, key);
      if (descProp) {
        describe = resolveStringValue(descProp.initializer, consts);
        break;
      }
    }
    const builderProp = getProp(first, 'builder');
    if (builderProp) builderNode = builderProp.initializer;
  } else {
    return null;
  }
  if (!commandString) return null;

  // Parse `name <pos> [pos]` → name + positional list.
  const parts = commandString.trim().split(/\s+/);
  const name = parts[0];
  const positionals = parts.slice(1).map(parsePositionalToken);

  // Clean up aliases: they can be written as `'update <id>'` — strip
  // positional.
  if (aliases) {
    aliases = aliases.map((a) => a.split(/\s+/)[0]);
  }

  const node = {
    name,
    aliases: aliases || [],
    positionals,
    options: {},
    commands: {},
  };
  if (describe) node.describe = describe.trim();

  if (builderNode) walkBuilder(builderNode, node, consts);

  return node;
}

// Walks an arrow-function / function builder body, collecting
// `.options(...)` and `.command(...)` calls into the `node` accumulator.
function walkBuilder(builderNode, node, consts) {
  // A builder imported by name from a sibling command file
  // (`import { builder as subscribeBuilder } from './subscribe.js'` in
  // realtime.ts) is walked in that file's own scope, so its options, usage,
  // positionals, and examples come from the source instead of an override.
  const imported = resolveNamedImportBuilder(builderNode, consts);
  if (imported) {
    walkBuilder(imported.builder, node, imported.consts);
    return;
  }
  // A builder passed as a bare identifier (`.command('db', 'desc', dbBuilder)`)
  // resolves to its module-level function const, whose body we then walk. Only
  // `inspect db` does this today; the resolution is general.
  let resolvedBuilder = builderNode;
  if (builderNode && ts.isIdentifier(builderNode) && consts && consts.has(builderNode.text)) {
    const target = consts.get(builderNode.text);
    if (target && (ts.isArrowFunction(target) || ts.isFunctionExpression(target))) {
      resolvedBuilder = target;
    }
  }
  let body;
  if (ts.isArrowFunction(resolvedBuilder) || ts.isFunctionExpression(resolvedBuilder)) {
    body = resolvedBuilder.body;
  } else {
    body = resolvedBuilder;
  }
  // The body is either a block (with a return and/or expression
  // statements) or a single expression. Collect every candidate so we
  // don't silently drop chained calls spread across multiple statements.
  const exprs = [];
  if (body && ts.isBlock(body)) {
    for (const stmt of body.statements) {
      if (ts.isReturnStatement(stmt) && stmt.expression) {
        exprs.push(stmt.expression);
      } else if (ts.isExpressionStatement(stmt)) {
        exprs.push(stmt.expression);
      } else if (ts.isVariableStatement(stmt)) {
        for (const d of stmt.declarationList.declarations) {
          if (d.initializer) exprs.push(d.initializer);
        }
      }
    }
  } else if (body) {
    exprs.push(body);
  }
  if (exprs.length === 0) return;

  // Follow the fluent call chain: `argv.options({...}).command(...).command(...)`.
  // Unroll by recursing into the expression of each call's receiver.
  const visit = (e) => {
    if (!e) return;
    if (ts.isCallExpression(e)) {
      const callee = e.expression;
      if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.name)) {
        const method = callee.name.text;
        if (method === 'options') {
          // yargs.options({...}) or .options({...}). The argument is an object
          // literal, a bare identifier bound to one (`.options(scopeOptions)`),
          // or a factory call returning one. Merge it into the accumulator.
          const resolved = resolveOptionsObject(e.arguments[0], consts);
          if (resolved) {
            Object.assign(node.options, parseOptionsObject(resolved.obj, resolved.consts));
          }
        } else if (method === 'option') {
          // .option('name', { ... }) single-form.
          const nameArg = e.arguments[0];
          const specArg = e.arguments[1];
          const optName = stringLiteralValue(nameArg);
          if (optName && specArg && ts.isObjectLiteralExpression(specArg)) {
            const synth = ts.factory.createObjectLiteralExpression([
              ts.factory.createPropertyAssignment(ts.factory.createStringLiteral(optName), specArg),
            ]);
            Object.assign(node.options, parseOptionsObject(synth, consts));
          }
        } else if (method === 'demandOption') {
          // .demandOption('name' | ['a', 'b']) marks options required. Record the
          // names; resolveDemandedOptions resolves them against the built tree
          // (the option may be declared here or on a parent). yargs's optional
          // boolean second arg toggles the demand, so skip a literal `false`.
          const toggle = unwrapExpression(e.arguments[1]);
          const demanded = !toggle || toggle.kind !== ts.SyntaxKind.FalseKeyword;
          const arg = unwrapExpression(e.arguments[0]);
          const names = [];
          const single = stringLiteralValue(arg);
          if (single) names.push(single);
          else {
            const arr = arrayLiteralStrings(arg);
            if (arr) names.push(...arr);
          }
          if (demanded && names.length) {
            (node._demandOption || (node._demandOption = [])).push(...names);
          }
        } else if (method === 'command') {
          const sub =
            parseCommandCall(e.arguments, consts) ||
            parseImportedCommand(e.arguments, consts, node);
          if (sub) node.commands[sub.name] = sub;
        } else if (method === 'positional') {
          // .positional('name', { describe, type, choices, demandOption })
          // merges into the matching token parsed from the command string.
          const posName = stringLiteralValue(e.arguments[0]);
          const specArg = e.arguments[1];
          if (posName && specArg) {
            const spec = parseOptionSpec(specArg, consts);
            const target = (node.positionals || []).find(
              (p) => p.name === posName || p.name.split('|').includes(posName)
            );
            if (target) {
              if (spec.describe) target.describe = spec.describe;
              if (spec.type && spec.type !== 'unknown') target.type = spec.type;
              if (spec.choices) target.choices = spec.choices;
              if ('default' in spec) target.default = spec.default;
              if (spec.required) target.required = true;
            }
          }
        } else if (method === 'usage') {
          const u = resolveStringValue(e.arguments[0], consts);
          if (u) node.usage = u;
        } else if (method === 'example') {
          // Two forms: .example('cmd', 'desc') and .example([[cmd, desc], ...]).
          if (!node.examples) node.examples = [];
          const first = unwrapExpression(e.arguments[0]);
          if (first && ts.isArrayLiteralExpression(first)) {
            for (const el of first.elements) {
              const pair = unwrapExpression(el);
              if (pair && ts.isArrayLiteralExpression(pair)) {
                const cmd = resolveStringValue(pair.elements[0], consts);
                const desc = resolveStringValue(pair.elements[1], consts);
                if (cmd) node.examples.push({ command: cmd, description: desc || '' });
              }
            }
          } else {
            const cmd = resolveStringValue(e.arguments[0], consts);
            const desc = resolveStringValue(e.arguments[1], consts);
            if (cmd) node.examples.push({ command: cmd, description: desc || '' });
          }
        }
        // Continue walking up the chain.
        visit(callee.expression);
      } else if (ts.isIdentifier(callee)) {
        // Bare call like `yargs(...)` — stop.
      } else {
        visit(callee);
      }
    } else if (ts.isParenthesizedExpression(e)) {
      visit(e.expression);
    }
  };
  const examplesBefore = node.examples ? node.examples.length : 0;
  const commandsBefore = new Set(Object.keys(node.commands));
  for (const e of exprs) visit(e);
  // The fluent chain is visited outermost-call-first, so chained
  // `.command()` and `.example()` calls arrive in reverse source order.
  // Restore source order for both.
  const newCommands = Object.keys(node.commands).filter((k) => !commandsBefore.has(k));
  if (newCommands.length > 1) {
    const reordered = {};
    for (const k of Object.keys(node.commands)) {
      if (!commandsBefore.has(k)) continue;
      reordered[k] = node.commands[k];
    }
    for (const k of newCommands.reverse()) {
      reordered[k] = node.commands[k];
    }
    node.commands = reordered;
  }
  if (node.examples && node.examples.length > examplesBefore) {
    const added = node.examples.splice(examplesBefore).reverse();
    node.examples.push(...added);
  }
}

// Collects `import * as name from './file.js'` namespace imports as
// name → absolute .ts path, so a builder that mounts another command module
// (`.command(nested(computes))` in postgres.ts) can be resolved to its file.
function collectNamespaceImports(sf, srcFile) {
  const imports = new Map();
  sf.forEachChild((node) => {
    if (!ts.isImportDeclaration(node)) return;
    const spec = stringLiteralValue(node.moduleSpecifier);
    const bindings = node.importClause && node.importClause.namedBindings;
    if (!spec || !spec.startsWith('./') || !bindings || !ts.isNamespaceImport(bindings)) return;
    imports.set(
      bindings.name.text,
      path.join(path.dirname(srcFile), spec.replace(/^\.\//, '').replace(/\.js$/, '.ts'))
    );
  });
  return imports;
}

// Collects `import { builder as name } from './file.js'` named imports as
// local name → { file, imported } (absolute .ts path and the exported name),
// so a builder passed by identifier can be followed into its own file.
function collectNamedImports(sf, srcFile) {
  const imports = new Map();
  sf.forEachChild((node) => {
    if (!ts.isImportDeclaration(node)) return;
    const spec = stringLiteralValue(node.moduleSpecifier);
    const bindings = node.importClause && node.importClause.namedBindings;
    if (!spec || !spec.startsWith('./') || !bindings || !ts.isNamedImports(bindings)) return;
    const file = path.join(
      path.dirname(srcFile),
      spec.replace(/^\.\//, '').replace(/\.js$/, '.ts')
    );
    for (const el of bindings.elements) {
      imports.set(el.name.text, {
        file,
        imported: (el.propertyName || el.name).text,
      });
    }
  });
  return imports;
}

// Resolves a builder identifier bound by a named import to the exported
// builder in the imported file, with that file's consts (and a curried
// builder unwrapped). Returns null when the identifier isn't a named import
// from a ./ file, the file is already being mounted, or the export isn't found.
function resolveNamedImportBuilder(builderNode, consts) {
  if (!builderNode || !ts.isIdentifier(builderNode) || !consts) return null;
  const imports = consts.get(NAMED_IMPORTS);
  const ref = imports && imports.get(builderNode.text);
  if (!ref) return null;
  const mounting = consts.get(MOUNTING) || new Set();
  if (!fs.existsSync(ref.file) || mounting.has(ref.file)) return null;
  const sf = readSource(ref.file);
  let init;
  sf.forEachChild((n) => {
    if (init || !ts.isVariableStatement(n)) return;
    for (const decl of n.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.name.text === ref.imported && decl.initializer) {
        init = decl.initializer;
      }
    }
  });
  if (!init) return null;
  const fileConsts = buildFileConsts(sf, ref.file, consts.get(EXTERNAL_CONSTS), mounting);
  const curried = resolveCurriedBuilder(init, fileConsts);
  if (curried) return curried;
  const fn = unwrapExpression(init);
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return null;
  return { builder: fn, consts: fileConsts };
}

// Resolves a curried builder: `export const builder = builderFor('roles')`
// where `builderFor = (usage) => (argv) => argv.usage(`$0 ${usage} ...`)...`.
// Returns the inner builder with the outer parameter bound to the argument
// (or to `usageOverride`, used when the module is mounted under a parent
// group), or undefined when the initializer isn't that shape.
function resolveCurriedBuilder(init, consts, usageOverride) {
  const e = unwrapExpression(init);
  if (!e || !ts.isCallExpression(e) || !ts.isIdentifier(e.expression)) return undefined;
  const fn = consts.get(e.expression.text);
  if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) return undefined;
  const inner = unwrapExpression(fn.body);
  if (!inner || !(ts.isArrowFunction(inner) || ts.isFunctionExpression(inner))) return undefined;
  const param = fn.parameters[0];
  const bound = new Map(consts);
  const value =
    usageOverride !== undefined ? usageOverride : resolveStringValue(e.arguments[0], consts);
  if (param && ts.isIdentifier(param.name) && value !== undefined) {
    bound.set(param.name.text, ts.factory.createStringLiteral(value));
  }
  return { builder: inner, consts: bound };
}

// `.command(nested(computes))` / `.command(computes)`: a command module
// imported as a namespace and mounted as a subcommand of a group (postgres.ts
// re-mounts computes, databases, roles, connection-string, and psql). Parses
// the imported file as its own command, with its curried builder's usage
// bound to `<parent> <child>` (what postgres.ts's `nested()` passes).
function parseImportedCommand(callArgs, consts, parentNode) {
  const imports = consts && consts.get(NS_IMPORTS);
  if (!imports || callArgs.length === 0) return null;
  let arg = unwrapExpression(callArgs[0]);
  if (
    arg &&
    ts.isPropertyAccessExpression(arg) &&
    ts.isIdentifier(arg.expression) &&
    arg.name.text === 'command'
  ) {
    // `.command(loki.command, loki.describe, loki.builder, handler)`: the
    // module's exports passed one by one (logs.ts mounts loki this way). The
    // module is the same one the bare form names, so parse it the same way.
    arg = arg.expression;
  } else {
    if (callArgs.length !== 1) return null;
    if (arg && ts.isCallExpression(arg) && arg.arguments.length === 1) {
      arg = unwrapExpression(arg.arguments[0]);
    }
  }
  if (!arg || !ts.isIdentifier(arg) || !imports.has(arg.text)) return null;
  const file = imports.get(arg.text);
  // Guard against modules that mount each other (or themselves): yargs would
  // loop too, so skip the re-mount rather than recursing forever.
  const mounting = consts.get(MOUNTING) || new Set();
  if (!fs.existsSync(file) || mounting.has(file)) return null;
  const parsed = parseCommandFile(file, consts.get(EXTERNAL_CONSTS), {
    usagePrefix: parentNode.name,
    mounting,
  });
  return parsed.name ? parsed : null;
}

const NS_IMPORTS = Symbol('namespaceImports');
const NAMED_IMPORTS = Symbol('namedImports');
const EXTERNAL_CONSTS = Symbol('externalConsts');
const MOUNTING = Symbol('mountingFiles');
const BOUND_PARAMS = Symbol('boundFactoryParams');

// The scope a command file's builders resolve against. File-local consts
// shadow external ones (parameters.gen.ts). Function consts (builder
// functions passed by identifier) live in the same map so walkBuilder can
// resolve `.command('db', 'desc', dbBuilder)`.
function buildFileConsts(sf, srcFile, externalConsts, mounting) {
  const consts = new Map([
    ...(externalConsts || new Map()),
    ...collectModuleConsts(sf),
    ...collectFunctionConsts(sf),
  ]);
  consts.set(NS_IMPORTS, collectNamespaceImports(sf, srcFile));
  consts.set(NAMED_IMPORTS, collectNamedImports(sf, srcFile));
  consts.set(EXTERNAL_CONSTS, externalConsts);
  consts.set(MOUNTING, new Set([...(mounting || []), srcFile]));
  return consts;
}

function parseCommandFile(srcFile, externalConsts, { usagePrefix, mounting } = {}) {
  const sf = readSource(srcFile);
  const consts = buildFileConsts(sf, srcFile, externalConsts, mounting);
  const result = {
    name: null,
    aliases: [],
    positionals: [],
    options: {},
    commands: {},
  };

  // Two passes: the builder's `.positional()` specs merge into positionals
  // parsed from the `command` string, so `command` must be processed first
  // regardless of export order in the source file.
  const builders = [];
  sf.forEachChild((node) => {
    if (!ts.isVariableStatement(node)) return;
    // TS 5 moved modifier access behind `ts.getModifiers`. Fall back to
    // `node.modifiers` for older TS versions that ship transitively.
    const mods =
      typeof ts.canHaveModifiers === 'function' && ts.canHaveModifiers(node)
        ? ts.getModifiers(node) || []
        : node.modifiers || [];
    const isExport = mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!isExport) return;
    for (const decl of node.declarationList.declarations) {
      if (!ts.isIdentifier(decl.name)) continue;
      const varName = decl.name.text;
      if (varName === 'command') {
        const v = stringLiteralValue(decl.initializer);
        if (v) {
          const parts = v.trim().split(/\s+/);
          result.name = parts[0];
          result.positionals = parts.slice(1).map(parsePositionalToken);
        }
      } else if (varName === 'aliases') {
        const arr = arrayLiteralStrings(decl.initializer);
        if (arr) result.aliases = arr;
      } else if (varName === 'describe' || varName === 'description') {
        const d = resolveStringValue(decl.initializer, consts);
        if (d) result.describe = d.trim();
      } else if (varName === 'builder') {
        if (decl.initializer) builders.push(decl.initializer);
      }
    }
  });
  for (const b of builders) {
    const usageOverride = usagePrefix ? `${usagePrefix} ${result.name}` : undefined;
    const curried = resolveCurriedBuilder(b, consts, usageOverride);
    if (curried) walkBuilder(curried.builder, result, curried.consts);
    else walkBuilder(b, result, consts);
  }

  return result;
}

function parseGlobalOptions(cliSrc) {
  // `src/index.ts` wires global options. We don't need the full command
  // tree from it; just accumulate every `.option(...)` + `.options({...})`
  // call (skipping hidden: true).
  const sf = readSource(cliSrc);
  const consts = collectModuleConsts(sf);
  const bag = { commands: {}, options: {} };

  sf.forEachChild((node) => {
    if (ts.isVariableStatement(node)) {
      for (const decl of node.declarationList.declarations) {
        if (!decl.initializer) continue;
        walkBuilder(decl.initializer, bag, consts);
      }
    }
    // Also handle expression statements `builder = builder.method()...`.
    if (ts.isExpressionStatement(node)) {
      if (
        ts.isBinaryExpression(node.expression) &&
        node.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken
      ) {
        walkBuilder(node.expression.right, bag, consts);
      }
    }
  });

  // Strip hidden options from globals.
  const filtered = {};
  for (const [k, v] of Object.entries(bag.options)) {
    if (v.hidden) continue;
    filtered[k] = v;
  }

  // yargs built-ins wired via .help() / .version() in src/index.ts — real
  // flags on every invocation, but never declared through .options(), so
  // the AST walk can't see them.
  const src = readSource(cliSrc).getFullText();
  if (/\.help\(\)/.test(src)) {
    filtered.help = { type: 'boolean', describe: 'Show help', alias: 'h' };
  }
  if (/\.version\(/.test(src)) {
    filtered.version = { type: 'boolean', describe: 'Show version number', alias: 'v' };
  }
  return filtered;
}

// Reads the top-level keys (and their `describeProp` values) of a const
// object literal declared in a source file. Used to enumerate subcommands
// neonctl registers dynamically (see applyDynamicCommands). Returns an
// ordered array of `{ name, describe }`, or null if the const can't be
// resolved (source moved, const renamed) so the caller can fail loudly.
function enumerateConstEntries(srcFile, constName, describeProp) {
  if (!fs.existsSync(srcFile)) return null;
  const sf = readSource(srcFile);
  const consts = collectModuleConsts(sf);
  const obj = consts.get(constName);
  if (!obj || !ts.isObjectLiteralExpression(obj)) return null;
  const entries = [];
  for (const p of obj.properties) {
    if (!ts.isPropertyAssignment(p)) continue;
    let key;
    if (ts.isIdentifier(p.name)) key = p.name.text;
    else if (ts.isStringLiteral(p.name)) key = p.name.text;
    if (!key) continue;
    const entry = { name: key };
    const spec = resolveSpecObject(p.initializer, consts);
    if (spec) {
      const descProp = getProp(spec, describeProp);
      if (descProp && ts.isPropertyAssignment(descProp)) {
        const d = resolveStringValue(descProp.initializer, consts);
        if (d !== undefined) entry.describe = d.trim();
      }
    }
    entries.push(entry);
  }
  return entries;
}

// Injects subcommands that neonctl registers dynamically (in a loop over a
// const map) into the command tree. These are invisible to the static parser
// — `dynamic-commands.json` names the const and source file to enumerate. The
// parent node (e.g. `inspect db`) must already exist from the static walk;
// its options and usage came through Gap-1 identifier-builder resolution.
//
// A configured parent that isn't in this CLI version is skipped (the config is
// forward-compatible: it lies dormant until the command ships upstream). But a
// parent that IS present with a const that can't be enumerated throws — that's
// real drift (renamed/moved const) and must fail the refresh loudly rather
// than silently emit an empty leaf list.
function applyDynamicCommands(schema, src) {
  const configPath = path.join(__dirname, 'dynamic-commands.json');
  if (!fs.existsSync(configPath)) return schema;
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  for (const [cmdPath, spec] of Object.entries(config.commands || {})) {
    const parts = cmdPath.split('.');
    let node = { commands: schema.commands };
    let missing = false;
    for (const part of parts) {
      node = node.commands && node.commands[part];
      if (!node) {
        missing = true;
        break;
      }
    }
    // Parent absent: this CLI version doesn't have the command yet. Skip.
    if (missing) continue;
    const srcFile = path.join(src, spec.sourceFile);
    const entries = enumerateConstEntries(srcFile, spec.enumerateConst, spec.describeProp);
    if (!entries || entries.length === 0) {
      throw new Error(
        `dynamic-commands.json: could not enumerate "${spec.enumerateConst}" in ${spec.sourceFile} ` +
          `for "${cmdPath}". The const may have been renamed or moved upstream — update the config.`
      );
    }
    node.commands = node.commands || {};
    for (const entry of entries) {
      const leaf = { aliases: [], positionals: [], options: {}, commands: {} };
      if (entry.describe) leaf.describe = entry.describe;
      node.commands[entry.name] = leaf;
    }
  }
  return schema;
}

// Backfills inherited option fields from a parent command onto the same-named
// options its subcommands declare. yargs merges a parent command's `.options()`
// into each subcommand, so a subcommand that re-declares an option only to
// change its describe (like `skills update`'s `yes: { describe }`) still gets
// the parent's `alias`, `type`, and `default`. The static parser reads each
// builder in isolation and misses this, so the subcommand's spec came out
// missing its alias and typed `unknown`.
//
// This is deliberately conservative: it only enriches options a subcommand
// ALREADY declares, and never copies a parent option a subcommand omits. A
// subcommand can hide or reject an inherited parent option (`skills update`
// hides and throws on `--agent`/`--skill`), so blindly propagating every parent
// option would add flags the subcommand doesn't actually accept. The
// subcommand's own fields always win; the parent only fills the gaps, and
// `hidden` is never inherited (a subcommand re-declaring an option means it).
//
// Scope: this models command→subcommand inheritance only. Global options are
// not in the inherited chain (each top-level command is seeded with `{}`), so a
// subcommand that re-declares a global with a partial spec isn't resolved here.
// That's fine today: every such case in the CLI is a hidden option, not one
// docs examples validate against.
function inheritParentOptions(node, inherited = {}) {
  const localOptions = node.options || {};
  for (const [name, spec] of Object.entries(localOptions)) {
    const parentSpec = inherited[name];
    if (!parentSpec || typeof parentSpec !== 'object') continue;
    for (const [key, value] of Object.entries(parentSpec)) {
      if (key === 'hidden') continue;
      // A local `type: "unknown"` is the parser's "couldn't tell" sentinel, so
      // treat it as a gap and let the parent's real type fill it (same rule the
      // `.positional()` merge uses).
      const isGap = !(key in spec) || (key === 'type' && spec[key] === 'unknown');
      if (isGap && value !== 'unknown') {
        // Clone object/array values (e.g. a `choices` array) so the subcommand
        // never shares a reference with the parent's spec.
        spec[key] = value && typeof value === 'object' ? structuredClone(value) : value;
      }
    }
  }
  const commands = node.commands || {};
  if (Object.keys(commands).length === 0) return;
  // Nearest ancestor wins: a subcommand inherits this node's resolved options
  // layered over what this node itself inherited from higher up.
  const childInherited = { ...inherited, ...localOptions };
  for (const sub of Object.values(commands)) {
    inheritParentOptions(sub, childInherited);
  }
}

// Turns the `_demandOption` names recorded by walkBuilder into `required` flags.
// A name demanded on the node that declares the option is required outright; a
// name declared on a group but demanded by EVERY direct subcommand is required
// group-wide (vpc_endpoints.ts: `region-id` is on `endpoint`, demanded on each
// leaf). The renderer shows one shared `required` per inherited option, so a
// mixed demand (not all subcommands) can only err toward optional.
function resolveDemandedOptions(node) {
  const children = Object.values(node.commands || {});
  const options = node.options || {};
  for (const name of node._demandOption || []) {
    if (options[name]) options[name].required = true;
  }
  if (children.length > 0) {
    for (const [name, spec] of Object.entries(options)) {
      if (spec.required) continue;
      if (children.every((c) => (c._demandOption || []).includes(name))) {
        spec.required = true;
      }
    }
  }
  children.forEach(resolveDemandedOptions);
}

function stripDemandedOptions(node) {
  delete node._demandOption;
  for (const sub of Object.values(node.commands || {})) stripDemandedOptions(sub);
}

// Deep-merges `overrides.json` (if present) into the schema. Overrides are
// the escape hatch for terse or missing upstream descriptions — same shape
// as the schema itself, merged key-by-key with overrides winning.
function applyOverrides(schema) {
  const overridesPath = path.join(__dirname, 'overrides.json');
  if (!fs.existsSync(overridesPath)) return schema;
  const overrides = JSON.parse(fs.readFileSync(overridesPath, 'utf8'));
  const merge = (target, src) => {
    for (const [k, v] of Object.entries(src)) {
      if (k.startsWith('_')) continue;
      // `null` deletes the key — used to drop a stale defaultText when an
      // override supplies a literal default in its place.
      if (v === null) {
        delete target[k];
        continue;
      }
      if (
        v &&
        typeof v === 'object' &&
        !Array.isArray(v) &&
        target[k] &&
        typeof target[k] === 'object'
      ) {
        merge(target[k], v);
      } else {
        target[k] = v;
      }
    }
  };
  merge(schema, overrides);
  return schema;
}

function buildSchema({ src } = {}) {
  if (!src) throw new Error('buildSchema requires a `src` path');
  const pkgPath = path.join(src, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const commandsDir = path.join(src, 'src', 'commands');

  // parameters.gen.ts holds OpenAPI-derived option specs referenced by
  // projects create/update et al. Make them resolvable from every command
  // file.
  const externalConsts = new Map();
  const parametersGen = path.join(src, 'src', 'parameters.gen.ts');
  if (fs.existsSync(parametersGen)) {
    for (const [k, v] of collectModuleConsts(readSource(parametersGen))) {
      externalConsts.set(k, v);
    }
  }
  // utils/api_enums.ts holds the const-object enums (NeonAuthOauthProviderId)
  // that command files build choice arrays from.
  const apiEnums = path.join(src, 'src', 'utils', 'api_enums.ts');
  if (fs.existsSync(apiEnums)) {
    for (const [k, v] of collectModuleConsts(readSource(apiEnums))) {
      if (!externalConsts.has(k)) externalConsts.set(k, v);
    }
  }
  // Pool exported consts across command files so cross-file imports
  // resolve (vpc_endpoints imports REGIONS from projects). File-local
  // consts shadow this pool inside parseCommandFile.
  const commandFiles = commandFilesFromIndex(commandsDir);
  for (const file of commandFiles) {
    const full = path.join(commandsDir, file);
    if (!fs.existsSync(full)) continue;
    for (const [k, v] of collectModuleConsts(readSource(full))) {
      if (!externalConsts.has(k)) externalConsts.set(k, v);
    }
  }

  const globalOptions = parseGlobalOptions(path.join(src, 'src', 'index.ts'));

  const commands = {};
  for (const file of commandFiles) {
    const full = path.join(commandsDir, file);
    if (!fs.existsSync(full)) continue;
    const parsed = parseCommandFile(full, externalConsts);
    if (!parsed.name) continue;
    const entry = {
      aliases: parsed.aliases,
      positionals: parsed.positionals,
      options: parsed.options,
      commands: parsed.commands,
    };
    if (parsed.describe) entry.describe = parsed.describe;
    if (parsed.usage) entry.usage = parsed.usage;
    if (parsed.examples) entry.examples = parsed.examples;
    // Backfill options a subcommand inherits from this command (yargs merges a
    // parent's `.options()` into its subcommands). Runs before overrides so a
    // hand-written override still has the final say. Dynamic subcommands are
    // injected later with no options, so running before applyDynamicCommands is
    // a no-op on them.
    inheritParentOptions(entry, {});
    commands[parsed.name] = entry;
  }

  const schema = applyDynamicCommands(
    {
      schemaVersion: 2,
      neonctlVersion: pkg.version,
      // The published binary names; `neon` is an alias of `neonctl`.
      binaries: ['neonctl', 'neon'],
      docsUrl: 'https://neon.com/docs/cli',
      globalOptions,
      commands,
    },
    src
  );
  // Resolve `.demandOption(...)` into `required` flags across the full tree
  // (so group demands reach the declaring ancestor), then drop the transient
  // field. Before overrides so a hand-written override still wins.
  const root = { commands: schema.commands };
  resolveDemandedOptions(root);
  stripDemandedOptions(root);
  return applyOverrides(schema);
}

const USAGE = [
  'Usage: node scripts/docs-checks/neonctl/generate-schema.js --src <path> [--out <file>]',
  '',
  '  --src <path>   Path to the CLI package in a neon-pkgs clone,',
  '                 e.g. ~/src/neon-pkgs/packages/cli',
  '                 (or set the NEONCTL_SRC environment variable).',
  '  --out <file>   Where to write the schema JSON. Defaults to the committed',
  '                 schema.json next to this script.',
].join('\n');

// Sorts a map object's keys alphabetically, returning a new object. Used to
// keep schema.json order stable regardless of the CLI's command-registration
// (import) order — otherwise an upstream reshuffle of src/commands/index.ts
// produces a huge, all-noise diff. Arrays (aliases, choices, positionals) are
// left as-is: their order can be meaningful.
function sortKeys(map) {
  const out = {};
  for (const key of Object.keys(map).sort()) out[key] = map[key];
  return out;
}

// Recursively sorts the command tree: every `commands` and `options` map is
// alphabetized, but each command entry keeps its authored key order
// (aliases, positionals, options, commands, describe, ...).
function sortCommandTree(commands) {
  const sorted = sortKeys(commands);
  for (const name of Object.keys(sorted)) {
    const entry = sorted[name];
    if (entry.options) entry.options = sortKeys(entry.options);
    if (entry.commands) entry.commands = sortCommandTree(entry.commands);
  }
  return sorted;
}

function main() {
  const args = process.argv.slice(2);
  let src = process.env.NEONCTL_SRC || null;
  let out = DEFAULT_OUT;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--src') {
      src = args[i + 1];
      i += 1;
    } else if (args[i] === '--out') {
      out = args[i + 1];
      i += 1;
    } else if (args[i] === '--help' || args[i] === '-h') {
      console.log(USAGE);
      process.exit(0);
    }
  }
  if (!src) {
    console.error(
      'Missing --src (or NEONCTL_SRC env var). Point it at packages/cli in a clone of https://github.com/neondatabase/neon-pkgs.\n'
    );
    console.error(USAGE);
    process.exit(2);
  }
  const resolvedSrc = path.resolve(src);
  if (!fs.existsSync(path.join(resolvedSrc, 'src', 'commands'))) {
    console.error(
      `No neonctl source found at ${resolvedSrc}. Expected the CLI package (packages/cli in a https://github.com/neondatabase/neon-pkgs clone) with a \`src/commands\` directory.`
    );
    process.exit(2);
  }
  const schema = buildSchema({ src: resolvedSrc });
  schema.commands = sortCommandTree(schema.commands);
  schema.globalOptions = sortKeys(schema.globalOptions);
  fs.writeFileSync(out, `${JSON.stringify(schema, null, 2)}\n`);
  const nCmds = Object.keys(schema.commands).length;
  const nLeafs = countLeaves(schema.commands);
  console.log(
    `Wrote schema for neonctl ${schema.neonctlVersion}: ${nCmds} top-level commands, ${nLeafs} leafs, ${Object.keys(schema.globalOptions).length} global options.`
  );
  console.log(`Output: ${out}`);
}

function countLeaves(commands) {
  let n = 0;
  for (const v of Object.values(commands)) {
    const children = v.commands || {};
    if (Object.keys(children).length === 0) n += 1;
    else n += countLeaves(children);
  }
  return n;
}

module.exports = {
  buildSchema,
  parseCommandFile,
  parseGlobalOptions,
  parseOptionsObject,
  parseCommandCall,
  enumerateConstEntries,
  inheritParentOptions,
};

if (require.main === module) main();
