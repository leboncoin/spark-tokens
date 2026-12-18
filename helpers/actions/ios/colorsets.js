const fs = require("fs-extra");
const { contents, darkAppearance, idiom, hcAppearance } = require("./consts");
const { memberName } = require("../../formats/utils");

/**
 * The asset catalogue folders and appearances that each theme fills.
 * A `Part` or `Pro` colour set gets four appearances: any (brand light),
 * dark (brand dark), high contrast (a11y light), and dark + high contrast
 * (a11y dark).
 */
const themes = {
  "part-light": { folders: ["Part"], appearances: [] },
  "part-dark": { folders: ["Part"], appearances: [darkAppearance] },
  "pro-light": { folders: ["Pro"], appearances: [] },
  "pro-dark": { folders: ["Pro"], appearances: [darkAppearance] },
  "a11y-light": { folders: ["Part", "Pro"], appearances: [hcAppearance] },
  "a11y-dark": {
    folders: ["Part", "Pro"],
    appearances: [darkAppearance, hcAppearance],
  },
};

const namespaceContents = {
  ...contents,
  properties: { "provides-namespace": true },
};

// DTCG colour object -> Xcode colour components.
function components(value) {
  if (value.colorSpace !== "srgb") {
    throw new Error(`Unsupported colour space ${value.colorSpace}`);
  }
  const [red, green, blue] = value.components.map((c) => c.toFixed(4));
  return { alpha: (value.alpha ?? 1).toFixed(4), blue, red, green };
}

function writeJson(path, json) {
  fs.ensureFileSync(path);
  fs.writeFileSync(path, JSON.stringify(json, null, 2));
}

// Adds one appearance to a colour set, creating the folders when missing.
function addColor({ assetPath, folder, name, value, appearances }) {
  const folderPath = `${assetPath}/${folder}`;
  if (!fs.existsSync(`${folderPath}/Contents.json`)) {
    writeJson(`${folderPath}/Contents.json`, namespaceContents);
  }

  // Style Dictionary runs once per theme, so the colour set might already
  // exist. In that case add the new appearance rather than writing over it.
  const colorsetPath = `${folderPath}/${name}.colorset/Contents.json`;
  const colorset = fs.existsSync(colorsetPath)
    ? fs.readJsonSync(colorsetPath)
    : { ...contents, colors: [] };

  const color = {
    idiom,
    color: { "color-space": `srgb`, components: components(value) },
  };
  if (appearances.length > 0) {
    color.appearances = appearances;
  }
  colorset.colors.push(color);
  writeJson(colorsetPath, colorset);
}

/**
 * This action writes the colour sets of one theme. `platform.theme` names the
 * theme, and `platform.palette` adds the palette colour sets.
 */
module.exports = {
  do: (dictionary, platform) => {
    const assetPath = `${platform.buildPath}SparkTokens.xcassets`;
    writeJson(`${assetPath}/Contents.json`, contents);

    const { folders, appearances } = themes[platform.theme];
    dictionary.allTokens
      .filter((token) => token.$type === `color`)
      .forEach((token) => {
        const name = memberName(token);
        if (token.path[0] === `palette`) {
          if (platform.palette) {
            addColor({ assetPath, folder: `Palette`, name, value: token.$value, appearances: [] });
          }
          return;
        }
        if (token.path[0] !== `color`) return;
        folders.forEach((folder) =>
          addColor({ assetPath, folder, name, value: token.$value, appearances })
        );
      });
  },
  undo: function (dictionary, platform) {
    // no undo
  },
};
