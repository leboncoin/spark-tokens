const test = require("node:test");
const assert = require("node:assert/strict");
const { color, opacity, lineHeightRatio } = require("./values");
const { validate } = require("./validate");

test("colours round components to 4 decimals and always carry alpha and hex", () => {
  assert.deepEqual(color({ r: 0.92549, g: 0.352941, b: 0.0745098, a: 1 }), {
    colorSpace: "srgb",
    components: [0.9255, 0.3529, 0.0745],
    alpha: 1,
    hex: "#ec5a13",
  });
  assert.equal(color({ r: 0, g: 0, b: 0 }).alpha, 1);
});

test("composite colours multiply the colour alpha by the opacity", () => {
  assert.equal(color({ r: 1, g: 1, b: 1, a: 1 }, 72).alpha, 0.72);
  assert.equal(color({ r: 0, g: 0, b: 0, a: 0.5 }, 50).alpha, 0.25);
  assert.equal(opacity(72), 0.72);
});

test("line height is the ratio to the font size", () => {
  assert.equal(lineHeightRatio(24, 16), 1.5);
  assert.equal(lineHeightRatio(20, 14), 1.4286);
});

test("the validator rejects unknown aliases, bad names, and differing themes", () => {
  const token = { $type: "color", $value: color({ r: 1, g: 0, b: 0 }) };
  const base = { palette: { palette: { red: token } }, foundation: {}, components: {} };
  const theme = { color: { main: { $type: "color", $value: "{palette.red}" } } };
  validate({ ...base, themes: { a: theme, b: theme } });
  assert.throws(() => validate({ ...base, themes: { a: { color: { main: { $type: "color", $value: "{palette.blue}" } } } } }), /unknown/);
  assert.throws(() => validate({ ...base, themes: { a: { color: { "Main 1": token } } } }), /invalid segments/);
  assert.throws(() => validate({ ...base, themes: { a: theme, b: { color: { other: token } } } }), /differ/);
  assert.throws(() => validate({ ...base, themes: { a: { color: { main: { $value: "{palette.red}" } } } } }), /no \$type/);
});
