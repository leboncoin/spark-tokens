const {
  assertUniqueNames,
  deprecation,
  memberName,
  number,
  paletteAlias,
  camelName,
  px,
  quote,
  textDecoration,
} = require("./utils");

/**
 * Jetpack Compose formats. Each one writes a Kotlin object in
 * `options.packageName` named `options.className`. Colour values come from the
 * `color/composeColor` transform.
 */

function kotlinObject({ options, imports, members }) {
  assertUniqueNames(
    members.map((member) => member.name),
    options.className
  );
  const body = members
    .map(({ name, type, value, token }) => {
      const reason = deprecation(token);
      const annotation = reason ? `\t@Deprecated(${quote(reason, true)})\n` : "";
      return `${annotation}\tval ${name}: ${type} = ${value}`;
    })
    .join("\n");
  return `package ${options.packageName || "com.adevinta.spark.tokens"}

${imports.map((name) => `import ${name}`).join("\n")}

@Suppress("unused")
internal object ${options.className} {
${body}
}
`;
}

// Global colours, for example `PaletteTokens.partAvocado50`.
function composePalette({ dictionary, options }) {
  return kotlinObject({
    options,
    imports: ["androidx.compose.ui.graphics.Color"],
    members: dictionary.allTokens.map((token) => ({
      name: memberName(token),
      type: "Color",
      value: token.$value,
      token,
    })),
  });
}

// Theme colours. A colour that aliases the palette references `PaletteTokens`.
function composeThemeColors({ dictionary, options }) {
  return kotlinObject({
    options,
    imports: ["androidx.compose.ui.graphics.Color"],
    members: dictionary.allTokens.map((token) => {
      const alias = paletteAlias(token);
      return {
        name: memberName(token),
        type: "Color",
        value: alias ? `PaletteTokens.${camelName(alias)}` : token.$value,
        token,
      };
    }),
  });
}

// Spacing, radius, border width, and component sizes as Dp, opacity as Float.
function composeFoundation({ dictionary, options }) {
  return kotlinObject({
    options,
    imports: ["androidx.compose.ui.unit.Dp", "androidx.compose.ui.unit.dp"],
    members: dictionary.allTokens.map((token) =>
      token.$type === "number"
        ? {
            name: camelName(token.path),
            type: "Float",
            value: `${number(token.$value)}f`,
            token,
          }
        : {
            name: camelName(token.path),
            type: "Dp",
            value: `${number(px(token.$value))}.dp`,
            token,
          }
    ),
  });
}

const composeFontWeights = {
  100: "W100",
  200: "W200",
  300: "W300",
  400: "W400",
  500: "W500",
  600: "W600",
  700: "W700",
  800: "W800",
  900: "W900",
};

// Font families as String, typography styles as TextStyle.
function composeTypography({ dictionary, options }) {
  const members = dictionary.allTokens.map((token) => {
    if (token.$type === "fontFamily") {
      return {
        name: camelName(token.path),
        type: "String",
        value: quote(`${token.$value}`, true),
        token,
      };
    }
    const { fontSize, fontWeight, lineHeight, letterSpacing } = token.$value;
    const size = px(fontSize);
    const weight = composeFontWeights[fontWeight];
    if (!weight) {
      throw new Error(`Unsupported font weight ${fontWeight} in ${token.name}`);
    }
    const properties = [
      `fontWeight = FontWeight.${weight}`,
      `fontSize = ${number(size)}.sp`,
      `lineHeight = ${number((size * lineHeight).toFixed(2))}.sp`,
      `letterSpacing = ${number(px(letterSpacing ?? 0))}.sp`,
    ];
    if (textDecoration(token) === "underline") {
      properties.push(`textDecoration = TextDecoration.Underline`);
    }
    return {
      name: memberName(token),
      type: "TextStyle",
      value: `TextStyle(\n${properties
        .map((property) => `\t\t${property},`)
        .join("\n")}\n\t)`,
      token,
    };
  });
  return kotlinObject({
    options,
    imports: [
      "androidx.compose.ui.text.TextStyle",
      "androidx.compose.ui.text.font.FontWeight",
      "androidx.compose.ui.text.style.TextDecoration",
      "androidx.compose.ui.unit.sp",
    ],
    members,
  });
}

module.exports = {
  composeFoundation,
  composePalette,
  composeThemeColors,
  composeTypography,
};
