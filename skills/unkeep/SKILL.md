---
name: unkeep
description: Find when a detail changed across aligned image revisions, copy selected pixels from a previous draft, or verify a repair. Use for selective undo after an AI edit, missing accents, altered product labels and requests such as “ilk görseldeki dikişi geri getir, yeni taban kalsın”.
---

# Unkeep

Identify the approved reference, the latest draft and the detail to preserve. Use only the files the user has supplied or made available. Ask for the earlier draft if it is missing. Never assume access to an editor’s internal history.

## Check alignment

Inspect the images at native size. Compare landmarks around the detail. If the object has moved, changed angle or become covered, explain why a direct copy would fail and ask for an aligned source. Check both the lighting and any nearby changes the user wants to keep.

Use coordinates after orientation correction, measured from the top left. Write each box as x,y,width,height in pixels. Repeat `--box` for separate details. Use `--mask selection.png` instead for irregular shapes. The full-size mask should be white where you want the old pixels and black elsewhere. Transparent pixels are protected. Avoid including a new edit in the selection.

## Run locally

Use Node.js 20.9 or later. Run the bundled commands from the skill directory with absolute paths for the user's files. If Sharp is unavailable, copy package.json and scripts into a writable working directory and run `npm install --no-audit --no-fund` there. Keep image processing local.

For an inspection, supply the approved image first and the later revisions in order.

```sh
node scripts/unkeep.cjs scan first.png second.png last.png --box 60,44,56,52 --threshold 0 --map diff.png
```

Read the changed counts. The first flag indicates when the selected area crossed the percentage threshold relative to the approved image. The map compares only the last and first files. Inspect the actual change before attributing it to an error. Recompression alone can move pixel values. Stop here if the user only asked for an audit.

For a repair, use a new output path. Restore already verifies the encoded PNG. To check a file after another application has saved it, run verify with the same selection.

```sh
node scripts/unkeep.cjs restore first.png last.png --box 60,44,56,52 --out fixed.png
node scripts/unkeep.cjs verify first.png last.png fixed.png --box 60,44,56,52
```

Read the JSON even when verify exits with status 2. Report any mismatched pixels inside or outside the selection. Review the boundary for visible seams before delivering a repair. Give the user the PNG and a brief account of which revision supplied the pixels. Limit fidelity claims to decoded 8-bit sRGB values.
