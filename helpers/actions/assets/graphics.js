const fs = require("fs-extra");
const template = require("lodash/template");
const iosImageset = require("../ios/imagesets");
const androidVector = require("../android/vector");

/**
 * Nests the resolved token values by path for the SVG templates, for example
 * `color.main` is "#ec5a13" and `borderWidth.md` is 2 (pixels).
 */
function templateData(dictionary) {
  const data = {};
  dictionary.allTokens.forEach((token) => {
    const value = token.$value;
    const leaf =
      value && typeof value === `object` && value.unit === `px`
        ? value.value
        : value;
    let node = data;
    token.path.slice(0, -1).forEach((segment) => {
      node = node[segment] = node[segment] || {};
    });
    node[token.path[token.path.length - 1]] = leaf;
  });
  return data;
}

/**
 * This is a custom [Style Dictionary action](https://amzn.github.io/style-dictionary/#/actions)
 * that will generate all of the graphics for each platform (android, ios, web) based on
 * the SVG tokens defined in our Style Dictionary.
 */
module.exports = {
  // An action in Style Dictionary has `do` and `undo` functions, which take the transformed
  // and resolved dictionary object containing all the tokens and the platform configuration
  // of the platform that called this action.
  do: (dictionary, config) => {
    const { androidPath, iosPath, buildPath, mode } = config;

    const data = templateData(dictionary);

    dictionary.allTokens
      .filter((token) => {
        return token.path[0] === `image`;
      })
      .forEach((token) => {
        const name = token.path[token.path.length - 1];
        const value = token.$value;

        // Read the file from the token's value and turn it into a
        // [lodash template](https://lodash.com/docs/4.17.15#template)
        // This is why the original SVG files have `<%= color.main %>` in them.
        // That is the lodash template's way of using data in the template.
        // `src` is now a function that will accept a data object that will be used
        // to generate a finished output.
        const src = template(fs.readFileSync(value));

        // Generate the final SVG output by passing in the token values
        // to resolve the references. `svg` is the finished SVG string
        // that can now be written to a file or passed to other functions
        // to translate it to a PNG or Android Vector Drawable
        const svg = src(data);

        // Make sure the directory exists and write the new SVG file
        const outputPath = `${buildPath || ""}${name}-${mode}.svg`;
        fs.ensureFileSync(outputPath);
        fs.writeFileSync(outputPath, svg);
        console.log(`✔︎  ${outputPath}`);

        // This will take the SVG and convert it into Android Vector Drawable format
        // Not optimized for now
        androidVector({ androidPath, name, svg, mode });

        // This will take the SVG and convert it to a PNG and create the metadata
        // for an iOS imageset
        iosImageset({ iosPath, name, svg, mode });
      });
  },

  undo: (dictionary, config) => {
    // no clean action
  },
};
