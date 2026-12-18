# SPARK TOKENS

A tool for synchronizing Spark design tokens between Figma and our three platforms (web, Android, iOS).

## PROJECT SETUP

1. Install Node.js 22 or later. Style Dictionary 5 needs it.
2. Clone the repository: `git clone https://github.com/adevinta/spark-tokens && cd spark-tokens`
3. Install dependencies: `npm ci`
4. Run Style Dictionary: `npm run build`

`npm run build` runs three steps:

1. `prebuild` lists the icons in `tokens/spark/asset/icons.json5` and runs `npm run dtcg:figma`, which writes the [sanitised DTCG tokens](#sanitised-dtcg-tokens) to `build/dtcg/spark`.
2. `build` runs [build.mjs](build.mjs). It runs Style Dictionary once per theme. Each run reads `palette.tokens.json`, `foundation.tokens.json`, `components.tokens.json`, one `themes/<theme>.tokens.json`, and the asset tokens in `tokens/spark/asset`.
3. `postbuild` runs the SVG icon checks.

`npm start` builds once, then builds again when `tokens/spark/figma` or `helpers/dtcg/figma` changes.

## BUILD OUTPUTS

The themes are `part-light`, `part-dark`, `pro-light`, `pro-dark`, `a11y-light`, and `a11y-dark`. The default theme is `part-light`.

| Platform | Path | Contents |
| --- | --- | --- |
| Web | `build/web/dist/spark/variables.css` | `:root` with the palette, foundation, components, and `part-light` colours. Theme colours reference the palette, for example `--color-main: var(--palette-part-clementine-500)`. Typography and shadows are CSS shorthands. |
| Web | `build/web/dist/spark/themes/<theme>.css` | The colours of one theme under `[data-theme="<theme>"]`, with the palette references kept. |
| Web | `build/web/dist/spark/json/<theme>.json` | Every token of one theme as a flat map of resolved values. |
| Web | `build/web/dist/spark/icons`, `images` | The optimised icons, and the demo graphics per mode (`light`, `dark`, `hc`, `hcDark`). |
| Android | `build/android/sparktokens/src/main/kotlin` | Compose objects in `com.adevinta.spark.tokens`: `PaletteTokens`, `FoundationTokens` (Dp sizes, Float opacities), `TypographyTokens` (TextStyle), and one `<Theme>ColorTokens` object per theme, for example `PartLightColorTokens`. |
| Android | `build/android/sparktokens/src/main/res` | `values/colors.xml` (palette and `part-light`), `values-night/colors.xml` (`part-dark`), `values/dimens.xml`, `values/font_dimens.xml`, and the demo graphics as vector drawables. |
| iOS | `build/ios/dist/spark/SparkTokens.xcassets` | Colour sets in the `Palette`, `Part`, and `Pro` namespaces, and the demo graphics as image sets. A `Part` or `Pro` colour set has four appearances: the brand light theme, the brand dark theme, `a11y-light` for high contrast, and `a11y-dark` for dark high contrast. |
| iOS | `build/ios/dist/spark/*.swift` | `Color.swift` (for example `SparkColor.Part.main`), `Size.swift`, `Opacity.swift`, `Typography.swift`, and `Image.swift`. |

Deprecated tokens get `@Deprecated` in Kotlin and `@available(*, deprecated)` in Swift, with the reason from `$deprecated`.

The demo graphics in `assets/spark/demo` are [lodash templates](https://lodash.com/docs/4.17.15#template). They read the resolved token values by path, for example `<%= color.main %>` or `<%= borderWidth.md %>` (a number of pixels).

## PROJECT STRUCTURE

- [assets](assets): source SVG graphics.
- [build](build): demos and generated files from Style Dictionary.
- [helpers](helpers): custom actions and formats for Style Dictionary, and the DTCG scripts.
- [tokens](tokens): source files, organized by brand folders: the Figma snapshots, the asset tokens, and the inputs of `npm run dtcg`.
- [build.mjs](build.mjs): code that runs Style Dictionary.

## WEB DEMO

1. Navigate to the [build/web/demo](build/web/demo) directory: `cd build/web/demo`
2. Install dependencies by running `npm install`. This will also create a local dependency on our `spark-tokens` package with a symlink using npm link
3. Start [11ty](https://www.11ty.dev/) with `npm start`
4. Open `http://localhost:8080` in your web browser

Note: If you make any changes, you will need to restart the 11ty server because it passes through the generated files from Style Dictionary

## iOS DEMO

1. Ensure you have Xcode 12 or a newer version installed
2. You will also need [CocoaPods](https://cocoapods.org/) installed
3. Navigate to the [build/ios/demo](build/ios/demo) directory: `cd build/ios/demo`
4. Install the SparkTokens CocoaPod with `pod install`
5. Open the Xcode workspace: `open SparkTokensDemo.xcworkspace`
6. Click the ▶️ button to build and run the demo

Note: If you add new files in the Style Dictionary configuration, you will need to run `pod install` in the `build/ios/demo` directory again so CocoaPods can link the newly generated files into Xcode.

## ANDROID DEMO

1. Launch Android Studio
2. Click on "Open an existing project"
3. Navigate to the folder where you cloned the repository and select the [build/android](build/android) folder
4. Android Studio will sync dependencies
5. Click the ▶️ button at the top to build and run the app in an emulator (ensure you have an emulator downloaded)

Note: After making changes to the design tokens, rebuild Style Dictionary with `npm run build` in the root directory. Alternatively, use `npm start` to watch for changes. After Style Dictionary builds, rebuild the Android application by clicking the ▶️ button in Android Studio.

## BRAND USAGE

You can specify the brand folder from which you want to generate tokens. In [package.json](package.json), change the `"brand"` property to your brand's folder:

```
"brand": "spark",
```

Then, edit the following configuration files to adapt the demos to your brand's tokens:

- For the web demo: Modify the paths in [build/web/demo/.eleventy.js](build/web/demo/.eleventy.js) and [build/web/demo/\_data/color.js](/build/web/demo/_data/color.js)
- For the iOS demo: Adjust the paths for `spec.source_files`, `spec.public_header_files` and `spec.resources` in [SparkTokens.podspec](SparkTokens.podspec)
- For the Android demo, refactor the `sparktokens` module in Android Studio unless you are familiar with Gradle

## UNDERSTANDING THE DESIGN TOKEN STRUCTURE

We follow a three-tier approach as described by Brad Frost in his [article](https://bradfrost.com/blog/post/the-many-faces-of-themeable-design-systems/). In this approach, there are three tiers:

- **Tier 1 tokens**: These define the theme's design properties in the abstract, serving as the raw materials for the UI's visual language. For colors, it's our palette. Ex: `palette-part-clementine-500`
- **Tier 2 tokens**: They represent a semantic theme layer that maps Tier-1 tokens to high-level usage within a UI. For colors, it's our brand themes. Ex: `color-main`
- **Tier 3 tokens**: These are specific to components and are mapped to Tier-2 tokens. Ex: `component-button-radius`

This structure helps organize and manage design tokens effectively within the design system.

## EXPORTING DESIGN TOKENS

Design tokens are exported from Figma using the [Design Tokens](https://www.figma.com/community/plugin/888356646278934516/Design-Tokens) extension. To export design tokens, follow these steps:

1. Open Figma and navigate to your library file where your styles are defined. You will need a core palette and two themes using this palette, one light and one dark.
2. Click on the Resources menu icon, then on the Plugin tab, search for the [Design Tokens](https://www.figma.com/community/plugin/888356646278934516/Design-Tokens) Figma plugin.
3. Click on the down arrow next to the plugin name, select "Export Design Token file". Don't touch the File Export settings, select the design tokens you want to export. Here we are mostly interested in colors.
4. Click on Save & Export, name your JSON file figmaTokens.json.
5. Place the exported JSON file in your `color` folder within the tokens directory, under your brand's folder.

## Adding or updaring Icons

The global Process (from considering adding or updating an icon, to send it to production), is described [here in the DesignOPS playbook](https://playbook.mpi-internal.com/2c2e9ba82/p/258b11-icons).

### 1. Optimize the assets

First, make sure the added `svg` files are optimized and respect the standards:
- `24px by 24px` Viewbox
- Single `path` used in the svg (optimized file size using [svgo](https://github.com/svg/svgo))

### 2. Open a pull request

Then, add your svg files to `assets/spark/icons/` and open a pull request.

Pay attention to the Github actions triggered and make sure there are no errors in the `build` step.

### 2. Merge and deploy.

After reviewing and merging, two Github actions are triggered.

#### 2.1 Web action

The build process parses each icon and applies the following rules:

- **Multiplass** applies all the rules on any nested tag

- **Prettifies** the string output by adding 2 spaces on every nesting level

- **Removes** all attributes called “fill, stroke, stroke-with, xmlns”

- Adds data title to each icon

- **Adds fill**: “currentColor” and stroke: “none” to each `<svg>` opening parent tag

- **Removes Dimensions**: Removes the width and height attribute from the top-most `<svg>` element if specified, and replaces it with the viewBox attribute if missing.

- **Merge paths**: merge adjacent paths with the same attributes into one after checking for their possible intersection.

The resulting icons are placed into the “`build/web/dist/spark/icons`” directory.

Finally, all those files are pushed to a branch into another repository called [Polaris-web-icons](https://github.com/adevinta/polaris-web-icons). ([Read Spread its changes to all other platforms](https://zeroheight.com/2c2e9ba82/p/898a87-icons/t/335afd)).

#### 2.2 Android action

Apply SVGO and then convert them to Android Vector Drawables.

Push changes to the repo [leboncoin/spark-android](https://github.com/leboncoin/spark-android/) in the branch "chore-updated-icons" with the same commit message.

### UNDERSTANDING THE ICON SYNC PROCESS

- **Spark Tokens**: This repo acts as the central repository and definitive source for all icons. Any updates to the icon collection originate here. When an update occurs on the `main` branch, the entire icon set is seamlessly distributed to both the Spark (web) and Spark Android repositories using [GitHub Actions](.github/workflows/).
- [**Polaris web icons (web)**](https://github.com/adevinta/polaris-web-icons): Receives the icon set from Spark Tokens and converts them into React components, making them readily usable within web-based applications. A pull request is opened for developers to review, thanks to a [GitHub Action](https://github.com/adevinta/polaris-web-icons/blob/main/.github/workflows/pr-icon-update.yml).
- [**Spark Android**](https://github.com/leboncoin/spark-android): Receives Android Vector Drawables (AVDs) from Spark Tokens, ensuring compatibility and efficient integration into Android applications. A pull request is opened, thanks to a [GitHub Action](https://github.com/leboncoin/spark-android/blob/main/.github/workflows/pr-icon-updates.yml).
- [**Spark iOS**](https://github.com/adevinta/spark-ios): While not directly synced, Spark iOS relies on Spark Tokens as the primary source for icons. Manual integration is performed as needed to incorporate the latest icons in the iOS app.

## DELIVERING COLOUR TOKENS TO ANDROID

`npm run dtcg` writes the colour tokens in the [Design Tokens Community Group (DTCG) format](https://www.designtokens.org/tr/drafts/format/) to `build/android/dist/spark/dtcg/spark-core/tokens`:

- `palette.tokens.json`: the brand palette from `tokens/spark/color/figmaTokens.json`.
- `light.tokens.json` and `dark.tokens.json`: the semantic colours of each theme and the dim opacities from `tokens/spark/opacity/dim.json5`.

A semantic colour aliases the palette colour that its Figma description names, for example `{palette.blueribbon.500}`. When the description names no palette colour, or a palette colour with another value, the colour keeps its own hex value and the script prints a warning. [helpers/dtcg/names.js](helpers/dtcg/names.js) maps the Figma names to the token paths, so a change there renames the generated Kotlin.

When a change to `tokens/spark/color`, `tokens/spark/opacity`, or `helpers/dtcg` reaches `main`, the [deliver-tokens-to-spark-android](.github/workflows/deliver-tokens-to-spark-android.yml) workflow pushes the files to `spark-core/tokens` on the `chore-updated-tokens` branch of [leboncoin/spark-android](https://github.com/leboncoin/spark-android/). A spark-android workflow then generates the Kotlin tokens and opens a pull request. The push replaces the whole folder, so the workflow keeps the current spark-android `foundation.tokens.json` in it.

The workflow does not deliver these tokens yet:

- `foundation.tokens.json` (shapes, elevation, layout, and typography): spark-android exports it from its Kotlin code.
- `spark/tokens/components.tokens.json` (component tokens): spark-android maintains it by hand.
- The high-contrast themes, the hover states, and the per-colour dim colours.

## SANITISED DTCG TOKENS

`npm run dtcg:figma` reads the raw Figma snapshots `tokens/spark/figma/variables.json` and `tokens/spark/figma/styles.json`, and writes one platform-neutral set of tokens in the [DTCG Format Module 2025.10](https://www.designtokens.org/tr/2025.10/format/) to `build/dtcg/spark`. `npm run build` runs this script first, then converts this set to code for Android, iOS, and web (see [build outputs](#build-outputs)). The script deletes and recreates `build/dtcg/spark` on each run, then prints the files, the token counts, the warnings, and the skipped Figma items. `npm run test:dtcg` runs the tests.

| File | Contents |
| --- | --- |
| `palette.tokens.json` | The `_Palettes` colours as raw values, for example `palette.part.clementine.500`. |
| `themes/<theme>.tokens.json` | The `🎨 Colors` collection, one file per Figma mode: `part-light`, `part-dark`, `pro-light`, `pro-dark`, `a11y-light`, and `a11y-dark`. All six files hold the same paths. |
| `foundation.tokens.json` | Spacing, radius, border width, opacity, font primitives, typography from the text styles, shadows from the effect styles, and grids from the grid styles. |
| `components.tokens.json` | The `Components tokens` collection, for example `component.button.radius`. |
| `spark.resolver.json` | A [DTCG Resolver Module 2025.10](https://www.designtokens.org/tr/2025.10/resolver/) document. It uses the palette, foundation, and components as sets, and a `theme` modifier with the six themes. The default theme is `part-light`. |

Each path segment is camelCase ASCII, with no emoji, brackets, `#`, `&`, or spaces. [helpers/dtcg/figma/names.js](helpers/dtcg/figma/names.js) holds every naming rule and rename table, so a rename is a one-line change there. For example, `Main/On Main Container` becomes `color.onMainContainer`, `States/Main Hover` becomes `color.hover.main`, and `Dim/Main Dim 1 (Text)` becomes `color.dim.main.1` with the description "Text". An alias in Figma stays an alias, for example `"{palette.part.clementine.500}"`. When two Figma names map to the same path, or a name matches no rule, the script stops with an error.

A token is deprecated when its Figma name contains `⚠️` or `❌`, when its group is a `* ⚠️ Not use` group, or when its Figma scopes are empty. The script keeps these tokens, removes the markers from the name, and sets `$deprecated` to the reason, for example "Marked not to use in Figma" or "Hidden from Figma pickers".

DTCG cannot combine a colour with a separate opacity, but Figma can. For each such colour, the script writes the resolved colour of that theme, with its alpha multiplied by the opacity. The `com.leboncoin.spark` extension records the Figma source, so a converter can rebuild the link:

```json
"$extensions": {
  "com.leboncoin.spark": { "color": "{color.main}", "opacity": "{opacity.dim1}" }
}
```

The same extension holds `textDecoration` for typography tokens that Figma underlines.

## LICENSE

[MIT](LICENSE)
