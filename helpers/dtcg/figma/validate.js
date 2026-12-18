/**
 * Checks the sanitised token files and throws one error that lists every
 * problem: aliases that resolve to no token, tokens without a type, path
 * segments that break the naming rule, colour components outside 0 to 1, and
 * theme files whose paths differ.
 */
const SEGMENT = /^[a-z0-9][A-Za-z0-9]*$/;
const ALIAS = /^\{([^{}]+)\}$/;

const isToken = (node) => node && typeof node === "object" && "$value" in node;

/** Every token in a tree as `{ path, token, type }`, with the type inherited from the closest group. */
function tokens(tree, prefix = [], inherited) {
  const found = [];
  for (const [key, node] of Object.entries(tree)) {
    if (key.startsWith("$")) continue;
    const path = [...prefix, key];
    const type = node.$type || inherited;
    if (isToken(node)) found.push({ path, token: node, type });
    else found.push(...tokens(node, path, type));
  }
  return found;
}

/** Every string alias and every colour object inside a value. */
function walk(value, visit) {
  if (typeof value === "string") visit.alias(value);
  else if (Array.isArray(value)) value.forEach((item) => walk(item, visit));
  else if (value && typeof value === "object") {
    if ("colorSpace" in value) visit.color(value);
    Object.values(value).forEach((item) => walk(item, visit));
  }
}

function validate({ palette, foundation, components, themes }) {
  const errors = [];
  const files = { palette, foundation, components, ...themes };
  const listed = Object.fromEntries(Object.entries(files).map(([file, tree]) => [file, tokens(tree)]));

  for (const [file, list] of Object.entries(listed)) {
    for (const { path, token, type } of list) {
      const name = `${file}: ${path.join(".")}`;
      if (!type) errors.push(`${name} has no $type`);
      const bad = path.filter((segment) => !SEGMENT.test(segment));
      if (bad.length) errors.push(`${name} has invalid segments ${bad.join(", ")}`);
      walk([token.$value, token.$extensions], {
        alias: () => {},
        color: ({ components: channels, alpha }) => {
          if ([...channels, alpha].some((channel) => !(channel >= 0 && channel <= 1))) {
            errors.push(`${name} has a colour component outside 0 to 1`);
          }
        },
      });
    }
  }

  const themeNames = Object.keys(themes);
  const pathsOf = (file) => listed[file].map(({ path }) => path.join(".")).sort();
  const reference = pathsOf(themeNames[0]).join("\n");
  for (const theme of themeNames.slice(1)) {
    if (pathsOf(theme).join("\n") !== reference) errors.push(`${theme} paths differ from ${themeNames[0]}`);
  }

  for (const theme of themeNames) {
    const combined = new Map();
    for (const file of ["palette", "foundation", "components", theme]) {
      for (const entry of listed[file]) combined.set(entry.path.join("."), entry);
    }
    for (const file of ["palette", "foundation", "components", theme]) {
      for (const { path, token, type } of listed[file]) {
        walk([token.$value, token.$extensions], {
          color: () => {},
          alias: (text) => {
            const match = ALIAS.exec(text);
            if (!match) return;
            const target = combined.get(match[1]);
            if (!target) errors.push(`${file}: ${path.join(".")} aliases unknown ${text} with theme ${theme}`);
            else if (token.$value === text && target.type !== type) {
              errors.push(`${file}: ${path.join(".")} (${type}) aliases ${text} (${target.type})`);
            }
          },
        });
      }
    }
  }

  const unique = [...new Set(errors)];
  if (unique.length) throw new Error(`DTCG validation failed:\n- ${unique.join("\n- ")}`);
}

module.exports = { validate, tokens };
