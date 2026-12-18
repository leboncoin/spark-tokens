/**
 * Maps Figma collection, mode, variable, and style names to DTCG token paths.
 *
 * Every path segment is camelCase ASCII. The tables below hold every rename,
 * so a rename is a one-line change. A function returns `{ path }` for a token,
 * `{ skip }` with a reason for a Figma item that is not a token, and throws for
 * a name that no rule covers.
 */
const { camelCase: changeCaseCamel, camelCaseTransformMerge } = require("change-case");

/** `🎨 Colors` modes to theme file names. */
const THEME_MODES = {
  "🟠 [PART] LightMode ☀️": "part-light",
  "🟠 [PART] DarkMode 🌚": "part-dark",
  "🔵 [PRO] LightMode ☀️": "pro-light",
  "🔵 [PRO] DarkMode 🌚": "pro-dark",
  "🔲 [A11Y] Contrast ☀️": "a11y-light",
  "🔲 [A11Y] Contrast 🌚": "a11y-dark",
};

/** Whole Figma names whose path no general rule gives. Keys are the names after `NAME_FIXES`. */
const PATH_OVERRIDES = {
  "🎨 Colors": {
    "Extra/Elevation/Shadow": ["color", "shadow"],
    "Extra/Focus/#1 - Surface": ["color", "focus", "ring1"],
    "Extra/Focus/#2 - Blue": ["color", "focus", "ring2"],
    // `color.focus` is the group of the focus rings above.
    "Focus ⚠️ Not use/Focus ⚠️ Not use": ["color", "focusLegacy"],
  },
};

/** Figma names that break the pattern of their siblings, with the corrected name. */
const NAME_FIXES = [
  ["ServiceDim ", "Service Dim "],
  ["Surface inverse ", "Surface Inverse "],
];

/** Figma items that are not tokens, with the reason. */
const SKIPPED = {
  "_Palettes": { "Extra/Color": "Placeholder colour" },
  "🎨 Colors": {
    "Color String": "Theme marker string, not a token",
    "States/Color": "Placeholder colour",
    "Extra/Color": "Placeholder colour",
  },
  paint: { "ui/color/primary": "Stray Material 3 paint style that matches no variable" },
  effect: { "iOS/Liquid Glass": "GLASS effect has no DTCG type" },
};

/** Descriptions for Figma variables that have none, by collection and name. */
const DESCRIPTIONS = {
  "⚪ Radius": { "Rounded-full": "Fully rounded (pill shape)" },
};

const SKIPPED_COLLECTIONS = {
  "⬜️ Corner Radius": "Hidden collection of per-corner aliases",
};

/** `🎨 Colors` groups whose tokens sit directly under `color`. Deprecated groups keep their name. */
const FLAT_COLOR_GROUPS = [
  "Main", "Support", "Accent", "AI", "Feedback", "Base",
  "Focus", "New", "Business", "Service",
];

/** The usage in brackets after a dim colour name, to its description. */
const DIM_USAGES = {
  Text: "Text",
  Icon: "Icon",
  Disabled: "Disabled",
  "Low Elements": "Low elements",
  "Press&Ripple": "Press and ripple",
};

const SHADOW_STYLES = {
  "drop-shadow-sm": "sm",
  "drop-shadow": "default",
  "drop-shadow-md": "md",
  "drop-shadow-lg": "lg",
  "drop-shadow-xl": "xl",
  "drop-shadow-2xl": "2xl",
  "Focus-style": "focusRing",
};

/** Text style groups that merge into another group. */
const TEXT_GROUPS = { "Title/Expanded ⚠️ Deprecated": "Title" };

const GRID_PLATFORMS = { Web: "web", Android: "android", iOS: "ios" };

const FONT_FAMILIES = { "Nunito Sans": "base" };
const FONT_WEIGHTS = { 400: "regular", 700: "bold" };

/** Line height to use for a text style whose line height is AUTO, by name of the style to copy it from. */
const AUTO_LINE_HEIGHTS = { "Action/Body 2 Link": "Action/Body 2 Link Highlight" };

const DEPRECATION = {
  marked: "Marked not to use in Figma",
  markedDeprecated: "Marked deprecated in Figma",
  hidden: "Hidden from Figma pickers",
};

const MARKER = /\s*[⚠❌]️?(?:\s*(?:Not use|Deprecated))?/gu;

const camelCase = (words) => changeCaseCamel(words, { transform: camelCaseTransformMerge });

const stripMarkers = (name) => name.replace(MARKER, "").trim();

const fixName = (name) => NAME_FIXES.reduce((fixed, [from, to]) => fixed.split(from).join(to), name);

/** The deprecation reason of a Figma name and scope list, or null. Pass no scopes for styles. */
function deprecationReason(name, scopes) {
  if (/[⚠❌]️?\s*Deprecated/u.test(name)) return DEPRECATION.markedDeprecated;
  if (/[⚠❌]/u.test(name)) return DEPRECATION.marked;
  if (Array.isArray(scopes) && scopes.length === 0) return DEPRECATION.hidden;
  return null;
}

function themeName(mode) {
  const theme = THEME_MODES[mode];
  if (!theme) throw new Error(`Unknown 🎨 Colors mode '${mode}'`);
  return theme;
}

function paletteName(name) {
  const segments = name.split("/");
  if (segments.length === 2) return { path: ["palette", segments[0].toLowerCase(), camelCase(segments[1])] };
  const [brand, family, shade] = segments;
  const match = segments.length === 3 && new RegExp(`^${family} (\\d+)$`).exec(shade);
  if (!match) throw new Error(`Unknown palette name '${name}'`);
  return { path: ["palette", brand.toLowerCase(), camelCase(family), match[1]] };
}

function colorName(name) {
  const [group, ...rest] = stripMarkers(name).split("/").map(stripMarkers);
  const leaf = rest.join("/");
  if (rest.length === 1 && FLAT_COLOR_GROUPS.includes(group)) return { path: ["color", camelCase(leaf)] };
  if (group === "States") {
    const match = /^(.+) Hover$/.exec(leaf);
    if (match) return { path: ["color", "hover", camelCase(match[1])] };
  }
  if (group === "Dim") {
    const match = /^(.+) Dim (\d+)(?: \((.+)\))?$/.exec(leaf);
    if (match) {
      const [, family, level, usage] = match;
      if (usage && !DIM_USAGES[usage]) throw new Error(`Unknown dim usage '${usage}' in '${name}'`);
      return { path: ["color", "dim", camelCase(family), level], description: usage && DIM_USAGES[usage] };
    }
  }
  throw new Error(`No naming rule for colour '${name}'`);
}

const prefixed = (prefix, root) => (name) => {
  const match = new RegExp(`^${prefix}(.+)$`).exec(name);
  if (!match) throw new Error(`No naming rule for '${name}' in ${root}`);
  return { path: [root, camelCase(match[1])] };
};

const COLLECTIONS = {
  "_Palettes": { file: "palette", name: paletteName },
  "🎨 Colors": { file: "theme", name: colorName },
  "📐 Spacing": { file: "foundation", name: (name) => ({ path: ["spacing", camelCase(name)] }) },
  "⚪ Radius": { file: "foundation", name: prefixed("Rounded-", "radius") },
  "🔲 Border Width": { file: "foundation", name: prefixed("border-", "borderWidth") },
  "🫥 Dim": {
    file: "foundation",
    name: (name) => {
      if (name === "Full") return { path: ["opacity", "full"], dropUnlessAliased: true };
      const match = /^Dim (\d+)$/.exec(name);
      if (!match) throw new Error(`No naming rule for opacity '${name}'`);
      return { path: ["opacity", `dim${match[1]}`] };
    },
  },
  "Components tokens": {
    file: "components",
    name: (name) => {
      const match = /^([a-z]+)-(.+)$/.exec(name);
      if (!match) throw new Error(`No naming rule for component token '${name}'`);
      return { path: ["component", camelCase(match[1]), camelCase(match[2])] };
    },
  },
};

/** The file and path of a Figma variable, or `{ skip }`. */
function variableName(collection, name) {
  if (SKIPPED_COLLECTIONS[collection]) return { skip: SKIPPED_COLLECTIONS[collection] };
  const reason = SKIPPED[collection] && SKIPPED[collection][name];
  if (reason) return { skip: reason };
  const rules = COLLECTIONS[collection];
  if (!rules) throw new Error(`Unknown collection '${collection}'`);
  const fixed = fixName(name);
  const override = PATH_OVERRIDES[collection] && PATH_OVERRIDES[collection][fixed];
  const description = DESCRIPTIONS[collection] && DESCRIPTIONS[collection][name];
  return {
    file: rules.file,
    ...(override ? { path: override } : rules.name(fixed)),
    ...(description && { description }),
  };
}

function textStyleName(name) {
  const segments = name.split("/");
  const leaf = segments.pop();
  const group = TEXT_GROUPS[segments.join("/")] || segments.join("/");
  if (!group || group.includes("/")) throw new Error(`No naming rule for text style '${name}'`);
  return { path: ["typography", camelCase(stripMarkers(group)), camelCase(stripMarkers(leaf))] };
}

function effectStyleName(name) {
  if (SKIPPED.effect[name]) return { skip: SKIPPED.effect[name] };
  if (!SHADOW_STYLES[name]) throw new Error(`No naming rule for effect style '${name}'`);
  return { path: ["shadow", SHADOW_STYLES[name]] };
}

function gridStyleName(name) {
  const [platform, leaf, ...rest] = name.split("/");
  if (!GRID_PLATFORMS[platform] || !leaf || rest.length) throw new Error(`No naming rule for grid style '${name}'`);
  return { path: ["grid", GRID_PLATFORMS[platform], camelCase(leaf)] };
}

function paintStyleName(name) {
  if (SKIPPED.paint[name]) return { skip: SKIPPED.paint[name] };
  throw new Error(`No naming rule for paint style '${name}'`);
}

function fontFamilyName(family) {
  if (!FONT_FAMILIES[family]) throw new Error(`Unknown font family '${family}'`);
  return ["font", "family", FONT_FAMILIES[family]];
}

function fontWeightName(weight) {
  if (!FONT_WEIGHTS[weight]) throw new Error(`Unknown font weight '${weight}'`);
  return ["font", "weight", FONT_WEIGHTS[weight]];
}

module.exports = {
  THEME_MODES,
  FONT_FAMILIES,
  FONT_WEIGHTS,
  AUTO_LINE_HEIGHTS,
  DEPRECATION,
  camelCase,
  stripMarkers,
  deprecationReason,
  themeName,
  variableName,
  textStyleName,
  effectStyleName,
  gridStyleName,
  paintStyleName,
  fontFamilyName,
  fontWeightName,
};
