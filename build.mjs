import { createRequire } from "node:module";
import StyleDictionary from "style-dictionary";

const require = createRequire(import.meta.url);
const fs = require("fs-extra");
const compose = require("./helpers/formats/compose");
const swift = require("./helpers/formats/swift");
const { pascalName } = require("./helpers/formats/utils");

// read brand folder
const brand = process.argv[2] || "spark";

const dtcgPath = `build/dtcg/${brand}/`;
const iosPath = `build/ios/dist/${brand}/`;
const androidRoot = `build/android/${brand}tokens/src/main`;
const androidPath = `${androidRoot}/res/`;
const composePath = `${androidRoot}/kotlin/`;
const webPath = `build/web/dist/${brand}/`;
const packageName = `com.adevinta.${brand}.tokens`;

// The themes of `spark.resolver.json`. The first one is the default theme.
const themes = [
  `part-light`,
  `part-dark`,
  `pro-light`,
  `pro-dark`,
  `a11y-light`,
  `a11y-dark`,
];
const defaultTheme = `part-light`;
const nightTheme = `part-dark`;

// The graphics actions name their outputs after these modes.
const graphicModes = {
  "part-light": `light`,
  "part-dark": `dark`,
  "a11y-light": `hc`,
  "a11y-dark": `hcDark`,
};

// before this runs we should clean the directories we are generating files in
// to make sure they are ✨clean✨
[iosPath, androidPath, composePath, webPath].forEach((dir) => {
  console.log(`🧹 cleaning ${dir}...`);
  fs.removeSync(dir);
});

const hooks = {
  actions: {
    generateColorsets: require("./helpers/actions/ios/colorsets"),
    generateGraphics: require("./helpers/actions/assets/graphics"),
    generateIcons: require("./helpers/actions/assets/icons"),
  },
  formats: {
    androidFontDimens: require("./helpers/formats/androidFontDimens"),
    swiftImage: require("./helpers/formats/swiftImage"),
    ...compose,
    ...swift,
  },
};

const root = (...names) => (token) => names.includes(token.path[0]);
const notAsset = (token) => token.$type !== `asset`;
const isThemeToken = (token) => token.filePath.includes(`/themes/`);
const dimensions = (token) =>
  root(`spacing`, `radius`, `borderWidth`, `component`)(token) &&
  token.$type === `dimension`;

function platforms(theme) {
  const isDefault = theme === defaultTheme;
  const mode = graphicModes[theme];
  const config = {
    css: {
      transformGroup: `css`,
      buildPath: webPath,
      files: [
        isDefault && {
          destination: `variables.css`,
          format: `css/variables`,
          filter: notAsset,
          options: { outputReferences: true },
        },
        {
          destination: `themes/${theme}.css`,
          format: `css/variables`,
          filter: isThemeToken,
          options: {
            outputReferences: true,
            selector: `[data-theme="${theme}"]`,
          },
        },
        {
          destination: `json/${theme}.json`,
          format: `json/flat`,
          filter: notAsset,
        },
      ].filter(Boolean),
    },

    compose: {
      transforms: [`name/camel`, `color/composeColor`],
      buildPath: composePath,
      options: { packageName },
      files: [
        {
          destination: `${pascalName(theme)}ColorTokens.kt`,
          format: `composeThemeColors`,
          filter: isThemeToken,
          options: { className: `${pascalName(theme)}ColorTokens` },
        },
        ...(isDefault
          ? [
              {
                destination: `PaletteTokens.kt`,
                format: `composePalette`,
                filter: root(`palette`),
                options: { className: `PaletteTokens` },
              },
              {
                destination: `FoundationTokens.kt`,
                format: `composeFoundation`,
                filter: (token) =>
                  dimensions(token) || root(`opacity`)(token),
                options: { className: `FoundationTokens` },
              },
              {
                destination: `TypographyTokens.kt`,
                format: `composeTypography`,
                filter: (token) =>
                  token.$type === `typography` ||
                  (root(`font`)(token) && token.$type === `fontFamily`),
                options: { className: `TypographyTokens` },
              },
            ]
          : []),
      ],
    },

    // `theme` and `palette` tell the colorsets action what to write.
    iosColors: {
      buildPath: iosPath,
      theme,
      palette: isDefault,
      files: [],
      actions: [`generateColorsets`],
    },
  };

  if (mode) {
    // `mode` lets the graphics action know which color mode it is run on.
    config.assets = {
      transforms: [`color/hex`],
      buildPath: `${webPath}images/`,
      iconPath: `${webPath}icons/`,
      iosPath,
      androidPath,
      mode,
      files: [],
      actions: isDefault
        ? [`generateGraphics`, `generateIcons`]
        : [`generateGraphics`],
    };
  }

  if (isDefault) {
    config.iOS = {
      transforms: [`name/camel`],
      buildPath: iosPath,
      files: [
        {
          destination: `Color.swift`,
          format: `swiftColor`,
          filter: (token) => token.$type === `color` && root(`palette`, `color`)(token),
          options: { brands: [`Part`, `Pro`] },
        },
        { destination: `Size.swift`, format: `swiftSize`, filter: dimensions },
        { destination: `Opacity.swift`, format: `swiftOpacity`, filter: root(`opacity`) },
        {
          destination: `Typography.swift`,
          format: `swiftTypography`,
          filter: (token) => token.$type === `typography`,
        },
        { destination: `Image.swift`, format: `swiftImage`, filter: root(`image`) },
      ],
    };
  }

  if (isDefault || theme === nightTheme) {
    // values/colors.xml keeps references to the palette. The night colours
    // hold only the theme tokens, with resolved values.
    const colors = isDefault
      ? (token) => token.$type === `color` && root(`palette`, `color`)(token)
      : (token) => isThemeToken(token) && token.$type === `color`;
    config.android = {
      transforms: [`name/snake`, `color/hex8android`, `size/dp`],
      buildPath: androidPath,
      files: [
        {
          destination: isDefault ? `values/colors.xml` : `values-night/colors.xml`,
          format: `android/resources`,
          filter: colors,
          options: { outputReferences: isDefault },
        },
        ...(isDefault
          ? [
              {
                destination: `values/dimens.xml`,
                format: `android/resources`,
                filter: dimensions,
              },
              {
                destination: `values/font_dimens.xml`,
                format: `androidFontDimens`,
                filter: (token) => token.$type === `typography`,
              },
            ]
          : []),
      ],
    };
  }

  return config;
}

for (const theme of themes) {
  console.log(`\n🎨 Building ${theme}...`);
  const styleDictionary = new StyleDictionary({
    usesDtcg: true,
    source: [
      `${dtcgPath}palette.tokens.json`,
      `${dtcgPath}foundation.tokens.json`,
      `${dtcgPath}components.tokens.json`,
      `${dtcgPath}themes/${theme}.tokens.json`,
      `tokens/${brand}/asset/*.json5`,
    ],
    hooks,
    platforms: platforms(theme),
  });
  await styleDictionary.buildAllPlatforms();
}
