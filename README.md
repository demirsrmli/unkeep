![Unkeep — Selective undo for AI edits](demo/wordmark.svg)

You asked for an orange camera. Somewhere along the way, **LUMA** became **LUWA**. Unkeep copies the correct lettering from an approved image and checks every pixel outside the selection against the latest revision.

| Approved · V1 | Latest · V3 | Restored |
| :---: | :---: | :---: |
| ![Silver camera labeled LUMA](demo/v1.png) | ![Orange camera with the wrong LUWA label](demo/v3.png) | ![Orange camera labeled LUMA](demo/restored.png) |

[Watch the 16-second demo](https://github.com/demirsrmli/unkeep/raw/refs/heads/main/demo/unkeep.mp4) · [Agent instructions](skills/unkeep/SKILL.md) · [MIT license](LICENSE)

## Ask your agent

Unkeep is an agent skill with a local Node.js tool. The agent interprets the request and locates the detail. The tool measures changes, copies the chosen pixels and verifies the resulting PNG. It makes no network requests. Your agent may have its own file handling policies.

```sh
npx skills add demirsrmli/unkeep --skill unkeep
```

Attach the aligned images in order and try this prompt.

> Use $unkeep to check the camera label across these three images. The first one is correct. Find the first revision where it changed, restore just the label on the latest image, and verify that the rest stayed the same.

The agent needs access to the files and a shell with Node.js 20.9 or later and the Sharp dependency declared in the skill folder. You can also run the script directly.

## Reproduce the example

```sh
git clone https://github.com/demirsrmli/unkeep.git
cd unkeep
npm install --prefix skills/unkeep --no-audit --no-fund
node skills/unkeep/scripts/unkeep.cjs scan demo/v1.png demo/v2.png demo/v3.png --box 128,191,216,68 --map drift.png
node skills/unkeep/scripts/unkeep.cjs restore demo/v1.png demo/v3.png --box 128,191,216,68 --out fixed.png
node --test tests/unkeep.test.cjs
```

These three purpose-built test images simulate a lettering error followed by a color change. The scan first flags [V2](demo/v2.png). In the final image, **1,295 pixels** were restored and **785,312 pixels** outside the selection were verified unchanged. The scan counts 1,250 differences because its default threshold ignores small differences. Restoration copies every selected pixel.

## Choose the region

- `--box x,y,width,height` uses pixels measured from the top-left after orientation correction.
- `--mask region.png` selects irregular areas. Use a full-size black and white mask. White selects, black or transparent protects. The mask is binary, with no feathering.
- `scan` compares each image to the first. Omit the region for a full-frame check. The optional map marks differences between the first and last images in red.
- `--threshold 12 --percent 1` flags a revision when at least 1% of selected pixels differ by more than 12 in any RGBA channel. Use `--threshold 0` to count every difference.
- `restore` takes two images, the approved source followed by the latest version. Use a fresh PNG output path. Existing files are never replaced.

## Limits

Use aligned, same-size static 8-bit PNG, JPEG or WebP images up to 25 megapixels. The script compares decoded sRGB pixels. It does not preserve metadata, infer intent or recover missing revisions. Recompression and lighting changes can trigger a flag. Objects that moved, rotated or became obscured need manual alignment or another source. All changes inside the selected area are replaced, so inspect the edges before publishing.

Created by [Demir Sürmeli](https://github.com/demirsrmli).
