/**
 * Shared helpers for the custom Kotlin, Swift, and Android formats.
 * They read the resolved DTCG values (`$value`) of the tokens.
 */

// ["dim", "main", "1"] -> "dimMain1"
function camelName(path) {
  return path
    .map((segment, index) =>
      index === 0 ? segment : segment.charAt(0).toUpperCase() + segment.slice(1)
    )
    .join("");
}

// "part-light" -> "PartLight"
function pascalName(name) {
  const camel = camelName(name.split(/[^a-zA-Z0-9]+/));
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}

// Name of the token without its first path segment, for example
// `palette.part.avocado.50` -> `partAvocado50`.
function memberName(token) {
  return camelName(token.path.slice(1));
}

// Fails when two tokens map to the same generated name.
function assertUniqueNames(names, file) {
  const seen = new Set();
  names.forEach((name) => {
    if (seen.has(name)) {
      throw new Error(`Duplicate name "${name}" in ${file}`);
    }
    seen.add(name);
  });
  return names;
}

// DTCG dimension object `{ value, unit: "px" }` -> number of pixels.
function px(value) {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && value.unit === "px") {
    return value.value;
  }
  throw new Error(`Unsupported dimension ${JSON.stringify(value)}`);
}

// 16 -> "16", 0.72 -> "0.72"
function number(value) {
  return `${Number(Number(value).toFixed(4))}`;
}

function deprecation(token) {
  const reason = token.$deprecated;
  if (!reason) return null;
  return typeof reason === "string" ? reason : "Deprecated";
}

// Escapes a string for a double-quoted Swift literal, or a Kotlin literal
// when `kotlin` is true (Kotlin also needs `$` escaped).
function quote(text, kotlin = false) {
  const escaped = text
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n");
  return `"${kotlin ? escaped.replace(/\$/g, "\\$") : escaped}"`;
}

// `{palette.part.avocado.50}` -> ["part", "avocado", "50"], otherwise null.
function paletteAlias(token) {
  const original = token.original.$value;
  const match =
    typeof original === "string" && /^\{palette\.([^}]+)\}$/.exec(original);
  return match ? match[1].split(".") : null;
}

function textDecoration(token) {
  const extension = token.$extensions && token.$extensions["com.leboncoin.spark"];
  return extension ? extension.textDecoration : undefined;
}

module.exports = {
  assertUniqueNames,
  camelName,
  deprecation,
  memberName,
  number,
  paletteAlias,
  pascalName,
  px,
  quote,
  textDecoration,
};
