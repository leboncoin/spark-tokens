/** Converts Figma values to DTCG values. */

const round = (value, decimals = 4) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

const byte = (channel) => Math.round(channel * 255).toString(16).padStart(2, "0");

/** A DTCG sRGB colour from Figma `{ r, g, b, a }` floats, with the alpha multiplied by `opacity` (0 to 100). */
function color({ r, g, b, a = 1 }, opacity = 100) {
  return {
    colorSpace: "srgb",
    components: [r, g, b].map((channel) => round(channel)),
    alpha: round((a * opacity) / 100),
    hex: `#${byte(r)}${byte(g)}${byte(b)}`,
  };
}

const dimension = (value) => ({ value, unit: "px" });

/** A Figma opacity (0 to 100) as a DTCG number (0 to 1). */
const opacity = (percent) => round(percent / 100);

/** A pixel line height as the DTCG multiplier of the font size. */
const lineHeightRatio = (lineHeight, fontSize) => round(lineHeight / fontSize);

const alias = (path) => `{${path.join(".")}}`;

module.exports = { round, color, dimension, opacity, lineHeightRatio, alias };
