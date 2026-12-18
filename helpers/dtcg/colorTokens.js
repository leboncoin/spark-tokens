/**
 * Writes the colour tokens in the DTCG format that spark-android generates its
 * Kotlin from: palette.tokens.json, light.tokens.json, and dark.tokens.json.
 *
 * A semantic colour aliases the palette token that its Figma description
 * names, for example `BlueRibbon 500`. When the description names no palette
 * token, or one whose value differs from the colour, the colour keeps its own
 * hex value and a warning names it.
 */
const fs = require("fs");
const path = require("path");
const { palettePath, colorName, opacityName } = require("./names");

const brand = process.argv[2] || "spark";
const tokensPath = `tokens/${brand}`;
const outputPath = `build/android/dist/${brand}/dtcg/spark-core/tokens`;

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`❌ Cannot read ${file}: ${error.message}`);
  }
};

const figma = readJson(`${tokensPath}/color/figmaTokens.json`).color;
const dims = readJson(`${tokensPath}/opacity/dim.json5`).opacity.dim;
const palette = figma["brand palette"];
const warnings = [];

/** `#rrggbbaa` from Figma as `#rrggbb`, keeping the alpha only when it is not opaque. */
function hex(value, location) {
  const match = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(
    String(value).toLowerCase()
  );
  if (!match) throw new Error(`❌ Unsupported colour '${value}' at ${location}`);
  const [, rgb, alpha = "ff"] = match;
  return alpha === "ff" ? `#${rgb}` : `#${rgb}${alpha}`;
}

/** The brand palette key that a Figma description names, such as `Pale Adevinta 200` for `paleadevinta 200`. */
function referencedPaletteKey(description) {
  const words = String(description || "").trim().split(/\s+/);
  const shade = /^\d+$/.test(words[words.length - 1]) ? words.pop() : null;
  const name = words.join("").toLowerCase();
  const key = shade ? `${name} ${shade}` : name;
  return key && palette[key] ? key : null;
}

function paletteTokens() {
  const groups = {};
  const singles = {};
  for (const [key, token] of Object.entries(palette)) {
    const tokenPath = palettePath(key);
    if (!tokenPath) continue;
    const value = { $value: hex(token.value, `brand palette.${key}`) };
    if (tokenPath.length === 1) {
      singles[tokenPath[0]] = value;
    } else {
      const [group, shade] = tokenPath;
      groups[group] = groups[group] || {};
      if (groups[group][shade]) {
        throw new Error(`❌ brand palette.${key} duplicates palette.${group}.${shade}`);
      }
      groups[group][shade] = value;
    }
  }
  const sorted = (object) =>
    Object.fromEntries(
      Object.keys(object)
        .sort()
        .map((key) => [key, object[key]])
    );
  return { palette: { $type: "color", ...sorted(groups), ...sorted(singles) } };
}

function colorValue(token, location) {
  const value = hex(token.value, location);
  const key = referencedPaletteKey(token.description);
  if (!key) {
    warnings.push(`${location}: '${token.description}' names no palette colour, kept ${value}`);
    return value;
  }
  const referenced = hex(palette[key].value, `brand palette.${key}`);
  if (referenced !== value) {
    warnings.push(
      `${location}: '${token.description}' is ${referenced} but the colour is ${value}, kept ${value}`
    );
    return value;
  }
  const tokenPath = palettePath(key);
  return tokenPath ? `{palette.${tokenPath.join(".")}}` : value;
}

function themeTokens(mode) {
  const colors = {};
  for (const [group, tokens] of Object.entries(figma[mode])) {
    for (const [key, token] of Object.entries(tokens)) {
      const name = colorName(group, key);
      if (!name) continue;
      if (colors[name]) {
        throw new Error(`❌ ${mode}.${group}.${key} duplicates color.${name}`);
      }
      colors[name] = { $value: colorValue(token, `${mode}.${group}.${key}`) };
    }
  }
  const opacity = {};
  for (const [level, token] of Object.entries(dims)) {
    if (typeof token.value !== "number" || token.value < 0 || token.value > 1) {
      throw new Error(`❌ Unsupported opacity '${token.value}' at opacity.dim.${level}. Use 0 to 1.`);
    }
    opacity[opacityName(level)] = { $value: token.value };
  }
  const sortedColors = Object.fromEntries(
    Object.keys(colors)
      .sort()
      .map((name) => [name, colors[name]])
  );
  return {
    color: { $type: "color", ...sortedColors },
    opacity: { $type: "number", ...opacity },
  };
}

const files = {
  "palette.tokens.json": paletteTokens(),
  "light.tokens.json": themeTokens("light"),
  "dark.tokens.json": themeTokens("dark"),
};

const names = (file) => Object.keys(files[file].color).join(",");
if (names("light.tokens.json") !== names("dark.tokens.json")) {
  throw new Error("❌ The light and dark themes do not have the same colours");
}

fs.rmSync(outputPath, { recursive: true, force: true });
fs.mkdirSync(outputPath, { recursive: true });
for (const [file, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(outputPath, file), `${JSON.stringify(content, null, 4)}\n`);
  console.log(`DTCG - ${path.join(outputPath, file)}`);
}
warnings.forEach((warning) => console.warn(`⚠️ ${warning}`));
