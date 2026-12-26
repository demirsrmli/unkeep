![Unkeep 1.1. An enlarged view of the restored dot over İ beside an İstanbul ferry poster.](demo/proof.png)

Unkeep copies part of an earlier image onto a later one. It works well when a small detail changes during an AI edit and the two images still line up.

On the ferry poster, the second draft lost the dot over **İ**. The third changed the colors. We want the lettering from the first draft and the blue water from the third.

[Download the offline editor](https://github.com/demirsrmli/unkeep/raw/refs/heads/main/Unkeep.html) · [Watch the 16-second demo](https://github.com/demirsrmli/unkeep/raw/refs/heads/main/demo/unkeep.mp4)

## Try it in a browser

Open the downloaded HTML file. Switch between **Latest** and **Result** to see the dot come back. Drag a new rectangle to see what else changed. **Save PNG** exports the result without the selection outline.

To use your own images, choose **Original** and **Latest** in the file panel. Both images must have the same dimensions. The editor works offline and accepts still PNG, JPEG and WebP files up to 16 megapixels each. It copies one rectangle at a time. Browsers can round color values in translucent areas. Use the command line for pixel verification.

## Use the agent skill

```sh
npx skills add demirsrmli/unkeep --skill unkeep
```

Give the agent the files in order and describe what to keep.

> Use $unkeep to find when the dot over İ disappeared. Bring it back from the first draft and keep the colors in the last one.

The [skill](skills/unkeep/SKILL.md) needs a shell, Node.js 20.9 or later and Sharp. It runs the image operations locally. Your agent's own file handling policies still apply.

## Reproduce the repair

The [original](demo/v1.png), [second draft](demo/v2.png) and [latest draft](demo/v3.png) are controlled examples. The title uses [Dubnium Serif](https://github.com/demirsrmli/dubnium-sans-serif-variable).

```sh
git clone https://github.com/demirsrmli/unkeep.git
cd unkeep
npm install --prefix skills/unkeep --no-audit --no-fund
node skills/unkeep/scripts/unkeep.cjs scan demo/v1.png demo/v2.png demo/v3.png --box 60,44,56,52 --threshold 0
node skills/unkeep/scripts/unkeep.cjs restore demo/v1.png demo/v3.png --box 60,44,56,52 --out fixed.png
node skills/unkeep/scripts/unkeep.cjs verify demo/v1.png demo/v3.png fixed.png --box 60,44,56,52
```

The first difference appears in draft 2. Restoring the dot changes 648 pixels in a 56 × 52 box. All 1,455,088 pixels outside the box match draft 3. Compare your output with the [reference PNG](demo/restored.png).

## Command reference

| Command | What it checks |
| --- | --- |
| `scan` | Compares each revision with the first. Add `--map changes.png` to mark differences between the first and last images in red. |
| `restore` | Copies the selected pixels and checks the encoded PNG before writing a new file. Existing files are protected. |
| `verify` | Checks a saved result against both inputs. Exit code 2 means a mismatch. Look at `wrongInside` and `changedOutside` to locate the problem. |

Use `--box x,y,width,height` with coordinates measured from the top left after orientation correction. Repeat the option to select several areas in one pass. Overlaps count once. For irregular shapes, use `--mask region.png` instead. White selects the original. Black and transparent areas keep the latest version. Only scan can run without a selection.

By default, scan counts a pixel when any RGBA channel differs by more than 12. It flags a revision once 1% of the selection changes. Adjust these limits with `--threshold` and `--percent`. Compression can trigger a flag.

The CLI reads aligned 8-bit still PNG, JPEG and WebP images up to 25 megapixels. It checks decoded sRGB pixels and discards metadata. If an object moved, rotated or changed lighting, a direct copy can leave a visible edge.

Run the tests with `node --test tests/unkeep.test.cjs`.

[Demir Sürmeli](https://github.com/demirsrmli) · [MIT license](LICENSE)
