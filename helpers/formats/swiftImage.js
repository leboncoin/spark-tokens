/**
 * This custom format creates an extension of the SwiftUI Image
 * class and adds all the image tokens as static variables so that
 * you can reference an image like: `Image.logo`.
 *
 * @example
 * ```swift
 * Image.logo
 * ```
 */
module.exports = function ({ dictionary, options }) {
  return (
    `import SwiftUI
extension Image {\n` +
    dictionary.allTokens
      .map((token) => {
        const name = token.path[token.path.length - 1];
        return `  public static var ${name}: Image {
    return Image.init("${name}", bundle: bundle)
  }`;
      })
      .join(`\n`) +
    `\n};`
  );
};
