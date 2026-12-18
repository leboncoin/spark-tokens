const {
  assertUniqueNames,
  camelName,
  deprecation,
  memberName,
  number,
  px,
  quote,
} = require("./utils");

/**
 * Swift formats. Colours come from the colour sets that
 * `helpers/actions/ios/colorsets.js` writes in `SparkTokens.xcassets`.
 */

function availability(token, indentation) {
  const reason = deprecation(token);
  return reason
    ? `${indentation}@available(*, deprecated, message: ${quote(reason)})\n`
    : "";
}

function staticVars(tokens, name, render, file) {
  assertUniqueNames(tokens.map(name), file);
  return tokens.map((token) => render(token, name(token))).join("\n");
}

/**
 * Exposes the asset colours by namespace, for example `SparkColor.Part.main`.
 * `options.brands` lists the brand namespaces of the theme colours. All themes
 * hold the same paths, so the current theme gives the names and deprecations.
 */
function swiftColor({ dictionary, options }) {
  const palette = dictionary.allTokens.filter((token) => token.path[0] === "palette");
  const theme = dictionary.allTokens.filter((token) => token.path[0] !== "palette");

  const namespace = (folder, tokens) =>
    `  public enum ${folder} {\n` +
    staticVars(
      tokens,
      memberName,
      (token, name) =>
        `${availability(token, "    ")}    public static var ${name}: Color {
      return Color("${folder}/${name}", bundle: bundle)
    }`,
      `Color.swift ${folder}`
    ) +
    `\n  }`;

  return `import SwiftUI

class DarkModeDesignTokens {}
let bundle = Bundle(for: DarkModeDesignTokens.self)

public enum SparkColor {
${[namespace("Palette", palette), ...options.brands.map((brand) => namespace(brand, theme))].join("\n\n")}
}
`;
}

// Spacing, radius, border width, and component sizes as CGFloat.
function swiftSize({ dictionary }) {
  return `import CoreGraphics

public class Size {
${staticVars(
  dictionary.allTokens,
  (token) => camelName(token.path),
  (token, name) =>
    `${availability(token, "  ")}  public static let ${name} = CGFloat(${px(token.$value).toFixed(2)})`,
  "Size.swift"
)}
}
`;
}

function swiftOpacity({ dictionary }) {
  return `import CoreGraphics

public class Opacity {
${staticVars(
  dictionary.allTokens,
  memberName,
  (token, name) =>
    `${availability(token, "  ")}  public static let ${name} = CGFloat(${number(token.$value)})`,
  "Opacity.swift"
)}
}
`;
}

const swiftFontWeights = {
  100: "ultraLight",
  200: "thin",
  300: "light",
  400: "regular",
  500: "medium",
  600: "semibold",
  700: "bold",
  800: "heavy",
  900: "black",
};

// Typography styles with font name, size, weight, and line height in points.
function swiftTypography({ dictionary }) {
  const styles = staticVars(
    dictionary.allTokens,
    memberName,
    (token, name) => {
      const { fontFamily, fontSize, fontWeight, lineHeight } = token.$value;
      const size = px(fontSize);
      const weight = swiftFontWeights[fontWeight];
      if (!weight) {
        throw new Error(`Unsupported font weight ${fontWeight} in ${token.name}`);
      }
      return `${availability(token, "  ")}  public static let ${name} = TypographyToken(
    fontName: ${quote(`${fontFamily}`)},
    size: ${number(size)},
    weight: .${weight},
    lineHeight: ${number((size * lineHeight).toFixed(2))}
  )`;
    },
    "Typography.swift"
  );
  return `import SwiftUI

public struct TypographyToken {
  public let fontName: String
  public let size: CGFloat
  public let weight: Font.Weight
  public let lineHeight: CGFloat
}

public class Typography {
${styles}
}
`;
}

module.exports = { swiftColor, swiftOpacity, swiftSize, swiftTypography };
