const { assertUniqueNames, number, px } = require("./utils");

/**
 * Writes the font size of each typography token as an Android `sp` dimension,
 * for example `typography_content_body1_font_size`.
 */
module.exports = function ({ dictionary }) {
  const names = assertUniqueNames(
    dictionary.allTokens.map((token) => `${token.name}_font_size`),
    "font_dimens.xml"
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<resources>
${dictionary.allTokens
  .map(
    (token, index) =>
      `  <dimen name="${names[index]}">${number(px(token.$value.fontSize))}sp</dimen>`
  )
  .join("\n")}
</resources>
`;
};
