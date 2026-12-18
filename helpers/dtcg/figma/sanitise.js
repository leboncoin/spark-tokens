/**
 * Reads the raw Figma snapshots in `tokens/<brand>/figma` and writes one
 * platform-neutral set of DTCG 2025.10 files to `build/dtcg/<brand>`:
 * palette, six themes, foundation, components, and a resolver document.
 *
 * Usage: node helpers/dtcg/figma/sanitise.js <brand>
 */
const fs = require("fs");
const path = require("path");
const names = require("./names");
const { color, dimension, opacity, lineHeightRatio, alias } = require("./values");
const { validate, tokens } = require("./validate");

const EXTENSION = "com.leboncoin.spark";
const FLOAT_TYPES = { spacing: "dimension", radius: "dimension", borderWidth: "dimension", component: "dimension", opacity: "number" };

const brand = process.argv[2] || "spark";
const inputPath = `tokens/${brand}/figma`;
const outputPath = `build/dtcg/${brand}`;

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`Cannot read ${file}: ${error.message}`);
  }
};

const collections = readJson(`${inputPath}/variables.json`);
const styles = readJson(`${inputPath}/styles.json`);
const warnings = [];
const skipped = [];

const byId = new Map();
for (const collection of collections) {
  for (const variable of collection.variables) byId.set(variable.id, { collection, variable });
}

const aliasedIds = new Set();
JSON.stringify([collections, styles], (key, value) => {
  if (key === "alias" && value && value.id) aliasedIds.add(value.id);
  return value;
});

const natural = (a, b) => a.name.localeCompare(b.name, "en", { numeric: true });
const cleanText = (text) => (text || "").split("\n").map((line) => line.trim()).join("\n").trim();

const trees = {
  palette: {},
  foundation: {},
  components: {},
  themes: Object.fromEntries(Object.values(names.THEME_MODES).map((theme) => [theme, {}])),
};
const sources = new Map();

/** Adds a token to a tree and throws when the path is taken or crosses another token. */
function setToken(tree, file, tokenPath, token, source) {
  let node = tree;
  tokenPath.forEach((segment, index) => {
    const key = `${file}:${tokenPath.slice(0, index + 1).join(".")}`;
    if (index === tokenPath.length - 1) {
      if (node[segment]) {
        throw new Error(`'${source}' and '${sources.get(key) || "a group"}' both map to ${tokenPath.join(".")}`);
      }
      node[segment] = token;
      sources.set(key, source);
    } else {
      if (node[segment] && "$value" in node[segment]) {
        throw new Error(`'${source}' needs ${tokenPath.join(".")} but '${sources.get(key)}' is a token there`);
      }
      node = node[segment] = node[segment] || {};
    }
  });
}

const nameCache = new Map();
function nameOf(id) {
  if (!nameCache.has(id)) {
    const { collection, variable } = byId.get(id);
    nameCache.set(id, names.variableName(collection.name, variable.name));
  }
  return nameCache.get(id);
}

function aliasTo(reference) {
  const target = nameOf(reference.id);
  if (!target.path) throw new Error(`Alias to skipped '${reference.collection} / ${reference.name}'`);
  return alias(target.path);
}

function modeOf(collection, mode) {
  if (collection.modes.length === 1) return collection.modes[0].name;
  if (collection.modes.some(({ name }) => name === mode)) return mode;
  throw new Error(`Collection '${collection.name}' has no mode '${mode}'`);
}

/** Follows aliases to the raw value in `mode`, multiplying composite opacities into the alpha. */
function resolve(value, mode) {
  if (value && value.alias) {
    const { collection, variable } = byId.get(value.alias.id);
    const targetMode = modeOf(collection, mode);
    return resolve(variable.valuesByMode[targetMode], targetMode);
  }
  if (value && typeof value === "object" && "opacity" in value) {
    const raw = resolve(value.color, mode);
    return { ...raw, a: (raw.a === undefined ? 1 : raw.a) * (resolve(value.opacity, mode) / 100) };
  }
  return value;
}

function variableToken(variable, name, mode) {
  const value = variable.valuesByMode[mode];
  const type = variable.resolvedType === "COLOR" ? "color" : FLOAT_TYPES[name.path[0]];
  if (!type || (variable.resolvedType !== "COLOR" && variable.resolvedType !== "FLOAT")) {
    throw new Error(`No type for ${variable.resolvedType} '${variable.name}'`);
  }
  const token = { $type: type };
  if (value.alias) {
    token.$value = aliasTo(value.alias);
  } else if (type === "color" && "opacity" in value) {
    const raw = resolve(value.color, mode);
    token.$value = color(raw, resolve(value.opacity, mode));
    token.$extensions = {
      [EXTENSION]: {
        color: value.color.alias ? aliasTo(value.color.alias) : color(value.color),
        opacity: value.opacity.alias ? aliasTo(value.opacity.alias) : opacity(value.opacity),
      },
    };
  } else if (type === "color") {
    token.$value = color(value);
  } else {
    token.$value = type === "number" ? opacity(value) : dimension(value);
  }
  const description = name.description || cleanText(variable.description);
  if (description) token.$description = description;
  const deprecated = names.deprecationReason(variable.name, variable.scopes);
  if (deprecated) token.$deprecated = deprecated;
  if (token.$extensions) {
    const { $extensions } = token;
    delete token.$extensions;
    token.$extensions = $extensions;
  }
  return token;
}

function addVariables() {
  for (const collection of collections) {
    const seenModes = new Set();
    for (const variable of [...collection.variables].sort(natural)) {
      const source = `${collection.name} / ${variable.name}`;
      const name = nameOf(variable.id);
      if (name.skip) {
        skipped.push(`${source}: ${name.skip}`);
        continue;
      }
      if (name.dropUnlessAliased && !aliasedIds.has(variable.id)) {
        skipped.push(`${source}: no token aliases it`);
        continue;
      }
      if (name.file === "theme") {
        for (const { name: mode } of collection.modes) {
          const theme = names.themeName(mode);
          seenModes.add(theme);
          setToken(trees.themes[theme], theme, name.path, variableToken(variable, name, mode), source);
        }
      } else {
        if (collection.modes.length !== 1) throw new Error(`Collection '${collection.name}' must have one mode`);
        const token = variableToken(variable, name, collection.modes[0].name);
        setToken(trees[name.file], name.file, name.path, token, source);
      }
    }
    if (seenModes.size && seenModes.size !== Object.keys(trees.themes).length) {
      throw new Error(`Collection '${collection.name}' does not cover every theme`);
    }
  }
}

function ensureFontToken(tokenPath, type, value, source) {
  const existing = tokenPath.reduce((node, segment) => node && node[segment], trees.foundation);
  if (existing) return;
  setToken(trees.foundation, "foundation", tokenPath, { $type: type, $value: value }, source);
}

function lineHeightOf(style) {
  if (style.lineHeight.unit === "PIXELS") return style.lineHeight.value;
  const fallback = names.AUTO_LINE_HEIGHTS[style.name];
  const source = fallback && styles.text.find(({ name }) => name === fallback);
  if (style.lineHeight.unit !== "AUTO" || !source || source.lineHeight.unit !== "PIXELS") {
    throw new Error(`Unsupported line height ${JSON.stringify(style.lineHeight)} in text style '${style.name}'`);
  }
  warnings.push(`Text style '${style.name}' has line height AUTO, used ${source.lineHeight.value}px from '${fallback}'`);
  return source.lineHeight.value;
}

function addTextStyles() {
  for (const style of [...styles.text].sort(natural)) {
    const source = `text style ${style.name}`;
    const { family, variationSettings = {} } = style.fontName;
    const familyPath = names.fontFamilyName(family);
    const weightPath = names.fontWeightName(variationSettings.wght);
    ensureFontToken(familyPath, "fontFamily", family, source);
    ensureFontToken(weightPath, "fontWeight", variationSettings.wght, source);
    if (style.letterSpacing.unit !== "PIXELS") {
      throw new Error(`Unsupported letter spacing unit ${style.letterSpacing.unit} in '${style.name}'`);
    }
    const token = {
      $type: "typography",
      $value: {
        fontFamily: alias(familyPath),
        fontSize: dimension(style.fontSize),
        fontWeight: alias(weightPath),
        letterSpacing: dimension(style.letterSpacing.value),
        lineHeight: lineHeightRatio(lineHeightOf(style), style.fontSize),
      },
    };
    const description = cleanText(style.description);
    if (description) token.$description = description;
    const deprecated = names.deprecationReason(style.name);
    if (deprecated) token.$deprecated = deprecated;
    if (style.textDecoration && style.textDecoration !== "NONE") {
      token.$extensions = { [EXTENSION]: { textDecoration: style.textDecoration.toLowerCase() } };
    }
    setToken(trees.foundation, "foundation", names.textStyleName(style.name).path, token, source);
  }
}

function shadowOf(effect, styleName) {
  if (effect.type !== "DROP_SHADOW" && effect.type !== "INNER_SHADOW") {
    throw new Error(`Unsupported effect ${effect.type} in effect style '${styleName}'`);
  }
  const bound = effect.boundVariables && effect.boundVariables.color;
  const shadow = {
    color: bound ? aliasTo(bound.alias) : color(effect.color),
    offsetX: dimension(effect.offset.x),
    offsetY: dimension(effect.offset.y),
    blur: dimension(effect.radius),
    spread: dimension(effect.spread || 0),
  };
  if (effect.type === "INNER_SHADOW") shadow.inset = true;
  return shadow;
}

function addEffectStyles() {
  for (const style of [...styles.effect].sort(natural)) {
    const name = names.effectStyleName(style.name);
    if (name.skip) {
      skipped.push(`effect style ${style.name}: ${name.skip}`);
      continue;
    }
    const shadows = style.effects.filter(({ visible }) => visible !== false).map((effect) => shadowOf(effect, style.name));
    const token = { $type: "shadow", $value: shadows.length === 1 ? shadows[0] : shadows };
    setToken(trees.foundation, "foundation", name.path, token, `effect style ${style.name}`);
  }
}

function addGridStyles() {
  for (const style of [...styles.grid].sort(natural)) {
    const source = `grid style ${style.name}`;
    const grids = style.layoutGrids.filter(({ visible }) => visible !== false);
    if (grids.length !== 1 || grids[0].pattern !== "COLUMNS") {
      throw new Error(`Grid style '${style.name}' must have one visible COLUMNS grid`);
    }
    const [grid] = grids;
    const base = names.gridStyleName(style.name).path;
    const bound = grid.boundVariables && grid.boundVariables.gutterSize;
    const add = (leaf, token) => setToken(trees.foundation, "foundation", [...base, leaf], token, source);
    add("columns", { $type: "number", $value: grid.count });
    add("gutter", { $type: "dimension", $value: bound ? aliasTo(bound.alias) : dimension(grid.gutterSize) });
    add("columnWidth", { $type: "dimension", $value: dimension(grid.sectionSize) });
    if (grid.offset !== undefined) add("margin", { $type: "dimension", $value: dimension(grid.offset) });
  }
}

function addPaintStyles() {
  for (const style of styles.paint) skipped.push(`paint style ${style.name}: ${names.paintStyleName(style.name).skip}`);
}

/** Hoists `$type` bottom-up to every group whose children all share it, keeping `$type` first. */
function reorder(group) {
  const children = {};
  for (const [key, child] of Object.entries(group)) {
    children[key] = key.startsWith("$") || "$value" in child ? child : reorder(child);
  }
  const nodes = Object.entries(children).filter(([key]) => !key.startsWith("$")).map(([, child]) => child);
  const types = new Set(nodes.map((child) => child.$type));
  if (types.size !== 1 || types.has(undefined)) return children;
  const [type] = types;
  nodes.forEach((child) => delete child.$type);
  return { $type: type, ...children };
}

function finalTree(tree) {
  const result = {};
  for (const [key, group] of Object.entries(tree)) {
    result[key] = "$value" in group ? group : reorder(group);
  }
  return result;
}

function resolverDocument(themeFiles) {
  const set = (file) => ({ sources: [{ $ref: file }] });
  return {
    $schema: "https://www.designtokens.org/schemas/2025.10/resolver.json",
    name: `${brand} design tokens`,
    version: "2025.10",
    description: "Sanitised from the Figma variables and styles. Pick a theme to resolve the tokens.",
    sets: {
      palette: set("palette.tokens.json"),
      foundation: set("foundation.tokens.json"),
      components: set("components.tokens.json"),
    },
    modifiers: {
      theme: {
        description: "Brand and light or dark theme",
        contexts: Object.fromEntries(themeFiles.map(([theme, file]) => [theme, [{ $ref: file }]])),
        default: "part-light",
      },
    },
    resolutionOrder: [
      { $ref: "#/sets/palette" },
      { $ref: "#/sets/foundation" },
      { $ref: "#/sets/components" },
      { $ref: "#/modifiers/theme" },
    ],
  };
}

function run() {
  addVariables();
  addTextStyles();
  addEffectStyles();
  addGridStyles();
  addPaintStyles();

  const output = {
    palette: finalTree(trees.palette),
    foundation: finalTree(trees.foundation),
    components: finalTree(trees.components),
    themes: Object.fromEntries(Object.entries(trees.themes).map(([theme, tree]) => [theme, finalTree(tree)])),
  };
  validate(output);

  const files = [
    ["palette.tokens.json", output.palette],
    ["foundation.tokens.json", output.foundation],
    ["components.tokens.json", output.components],
    ...Object.entries(output.themes).map(([theme, tree]) => [`themes/${theme}.tokens.json`, tree]),
  ];
  const themeFiles = Object.keys(output.themes).map((theme) => [theme, `themes/${theme}.tokens.json`]);

  fs.rmSync(outputPath, { recursive: true, force: true });
  fs.mkdirSync(path.join(outputPath, "themes"), { recursive: true });
  const write = (file, data) => fs.writeFileSync(path.join(outputPath, file), `${JSON.stringify(data, null, 2)}\n`);
  for (const [file, tree] of files) write(file, tree);
  write("spark.resolver.json", resolverDocument(themeFiles));

  console.log(`✅ DTCG tokens written to ${outputPath}`);
  for (const [file, tree] of files) console.log(`   ${file}: ${tokens(tree).length} tokens`);
  console.log("   spark.resolver.json");
  console.log(`⚠️  Warnings (${warnings.length})`);
  warnings.forEach((warning) => console.log(`   ${warning}`));
  console.log(`⏭️  Skipped (${skipped.length})`);
  skipped.forEach((item) => console.log(`   ${item}`));
}

run();
