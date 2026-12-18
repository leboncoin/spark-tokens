const test = require("node:test");
const assert = require("node:assert/strict");
const names = require("./names");

const pathOf = (collection, name) => names.variableName(collection, name).path.join(".");

test("palette names keep brand, family, and shade as segments", () => {
  assert.equal(pathOf("_Palettes", "PART/Clementine/Clementine 500"), "palette.part.clementine.500");
  assert.equal(pathOf("_Palettes", "PRO/Iris/Iris 500"), "palette.pro.iris.500");
  assert.equal(pathOf("_Palettes", "Extra/White"), "palette.extra.white");
  assert.equal(pathOf("_Palettes", "Social/Facebook"), "palette.social.facebook");
  assert.throws(() => names.variableName("_Palettes", "PART/Clementine/Plum 500"));
});

test("semantic colour families flatten to color.<leaf>", () => {
  assert.equal(pathOf("🎨 Colors", "Main/Main"), "color.main");
  assert.equal(pathOf("🎨 Colors", "Main/On Main Container"), "color.onMainContainer");
  assert.equal(pathOf("🎨 Colors", "Base/Background"), "color.background");
  assert.equal(pathOf("🎨 Colors", "AI/On AI"), "color.onAi");
  assert.equal(pathOf("🎨 Colors", "New ⚠️ Not use/New ⚠️ Not use"), "color.new");
});

test("hover, dim, and extra colours follow their own rules", () => {
  assert.equal(pathOf("🎨 Colors", "States/Main Container Hover"), "color.hover.mainContainer");
  assert.equal(pathOf("🎨 Colors", "States/Basic Hover ❌"), "color.hover.basic");
  const dim = names.variableName("🎨 Colors", "Dim/Main Dim 5 (Press&Ripple)");
  assert.equal(dim.path.join("."), "color.dim.main.5");
  assert.equal(dim.description, "Press and ripple");
  assert.equal(pathOf("🎨 Colors", "Dim/ServiceDim 4 (Low Elements)"), "color.dim.service.4");
  assert.equal(pathOf("🎨 Colors", "Dim/Surface inverse Dim 1"), "color.dim.surfaceInverse.1");
  assert.equal(pathOf("🎨 Colors", "Extra/Elevation/Shadow"), "color.shadow");
  assert.equal(pathOf("🎨 Colors", "Extra/Focus/#1 - Surface"), "color.focus.ring1");
  assert.equal(pathOf("🎨 Colors", "Extra/Focus/#2 - Blue"), "color.focus.ring2");
  assert.ok(names.variableName("🎨 Colors", "States/Color").skip);
  assert.throws(() => names.variableName("🎨 Colors", "Unknown/Thing"));
});

test("foundation and component names", () => {
  assert.equal(pathOf("📐 Spacing", "2xl"), "spacing.2xl");
  assert.equal(pathOf("⚪ Radius", "Rounded-md"), "radius.md");
  assert.equal(names.variableName("⚪ Radius", "Rounded-full").description, "Fully rounded (pill shape)");
  assert.equal(pathOf("🔲 Border Width", "border-sm"), "borderWidth.sm");
  assert.equal(pathOf("🫥 Dim", "Dim 1"), "opacity.dim1");
  assert.equal(pathOf("Components tokens", "button-radius"), "component.button.radius");
  assert.ok(names.variableName("⬜️ Corner Radius", "Top-left").skip);
  assert.throws(() => names.variableName("New collection", "x"));
});

test("style names", () => {
  assert.equal(names.textStyleName("Content/Body 1 Highlight").path.join("."), "typography.content.body1Highlight");
  assert.equal(names.textStyleName("Action/Caption link").path.join("."), "typography.action.captionLink");
  assert.equal(
    names.textStyleName("Title/Expanded ⚠️ Deprecated/Display 1 Expanded").path.join("."),
    "typography.title.display1Expanded"
  );
  assert.equal(names.effectStyleName("drop-shadow").path.join("."), "shadow.default");
  assert.equal(names.effectStyleName("Focus-style").path.join("."), "shadow.focusRing");
  assert.ok(names.effectStyleName("iOS/Liquid Glass").skip);
  assert.equal(names.gridStyleName("iOS/Tablet Portrait").path.join("."), "grid.ios.tabletPortrait");
  assert.throws(() => names.fontWeightName(500));
});

test("theme modes map to theme files and unknown modes throw", () => {
  assert.equal(names.themeName("🟠 [PART] LightMode ☀️"), "part-light");
  assert.equal(names.themeName("🔲 [A11Y] Contrast 🌚"), "a11y-dark");
  assert.throws(() => names.themeName("Mode 1"));
});

test("deprecation comes from markers, Not use groups, and empty scopes", () => {
  assert.equal(names.deprecationReason("States/Focus Hover ⚠️", ["ALL_SCOPES"]), names.DEPRECATION.marked);
  assert.equal(names.deprecationReason("States/Basic Hover ❌", []), names.DEPRECATION.marked);
  assert.equal(names.deprecationReason("New ⚠️ Not use/On New ⚠️ Not use", []), names.DEPRECATION.marked);
  assert.equal(names.deprecationReason("Dim/Focus Dim 1 (Text)", []), names.DEPRECATION.hidden);
  assert.equal(names.deprecationReason("Title/Expanded ⚠️ Deprecated/Subhead Expanded"), names.DEPRECATION.markedDeprecated);
  assert.equal(names.deprecationReason("Main/Main", ["ALL_FILLS"]), null);
  assert.equal(names.deprecationReason("Content/Body 1"), null);
});
