/**
 * Maps the Figma token names to the DTCG paths that spark-android reads.
 * spark-android turns each path into a Kotlin name, for example
 * `palette.blueribbon.500` into `PaletteTokens.Blueribbon500` and
 * `color.onMainContainer` into `LightColorTokens.onMainContainer`, so a change
 * here renames the generated Kotlin.
 */

// Palette entries that spark-android has no palette token for. A semantic
// colour that references one of them is written as its hex value.
const PALETTE_LITERALS = ["black", "white"];

// Figma theme groups and tokens that spark-android has no colour for.
const SKIPPED_GROUPS = ["basic", "dim", "states"];
const SKIPPED_TOKENS = ["on overlay"];

const RENAMED_TOKENS = { overlay: "scrim" };

const camelCase = (words) =>
  words
    .trim()
    .split(/\s+/)
    .map((word, index) =>
      index === 0
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    )
    .join("");

/**
 * The palette path of a Figma brand palette key, for example `blueribbon 500`
 * to `["blueribbon", "500"]`, or null when the entry is not a palette token.
 * Entries without a shade other than black and white are social brand
 * colours, which spark-android does not use.
 */
function palettePath(key) {
  const [name, shade, ...rest] = key.toLowerCase().trim().split(/\s+/);
  if (rest.length > 0 || PALETTE_LITERALS.includes(name)) return null;
  return shade ? [name, shade] : null;
}

/**
 * The `color` name of a Figma theme token, for example `on main container` in
 * `main` to `onMainContainer`, or null when spark-android has no such colour.
 */
function colorName(group, key) {
  if (SKIPPED_GROUPS.includes(group) || SKIPPED_TOKENS.includes(key)) {
    return null;
  }
  return RENAMED_TOKENS[key] || camelCase(key);
}

/** The `opacity` name of a dim level, for example `1` to `dim1`. */
const opacityName = (level) => `dim${level}`;

module.exports = { palettePath, colorName, opacityName };
