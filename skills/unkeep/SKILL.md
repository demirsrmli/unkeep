---
name: unkeep
description: Compare aligned image revisions and selectively undo unwanted AI edits. Use when someone wants to find when a logo, stitch, label, face detail or other area changed, restore it from a known good image, or check whether edits touched a protected region. Also handles Turkish requests such as “ilk görseldeki logoyu geri getir, yeni fon kalsın”.
---

# Unkeep

Use the local script when the user requests exact pixel restoration with Unkeep and the host permits it. Keep inputs local. Never overwrite the source files.

1. Identify the approved reference and the latest revision. Use the supplied order, filenames and instructions. Resolve any genuine ambiguity about which version is approved. Never claim access to an editor's hidden history.
2. Inspect the images at native resolution. Check position, perspective, subject scale, occlusion and lighting around the requested detail. Equal dimensions alone do not establish alignment. If the region has moved or the source is missing, explain the issue and request a compatible revision. Never invent replacement pixels.
3. Use Node.js 20.9+ with Sharp. Run the commands from this skill's directory, passing absolute file paths. If Sharp is missing, install the package dependencies in a writable working copy with `npm install --no-audit --no-fund`. Keep the scripts and package.json together.
4. Choose a tight box using top-left x,y,width,height in oriented pixels. For an irregular detail or overlapping edits use an aligned black and white mask with `--mask /path/mask.png` instead. White selects. Black and transparent pixels protect. If the intended boundary is ambiguous, ask for a marked selection before restoring.
5. Scan all supplied revisions from the approved reference forward. Use a fresh map filename. Omit the selection to scan the entire frame.

```sh
node scripts/unkeep.cjs scan good.png intermediate.png latest.png --box 10,20,80,40 --map changes.png
node scripts/unkeep.cjs restore good.png latest.png --box 10,20,80,40 --out restored.png
```

Compare the named region visually before deciding which revision to use. The scan compares every candidate with the first image. A pixel counts when any decoded RGBA channel differs by more than 12. The first revision with at least 1% changed pixels is flagged. Change these defaults using `--threshold` and `--percent`. For an exact audit use threshold 0 and read the changed counts. Treat a flag as a lead. Compression, intentional edits or lighting may explain it. The transparent red map shows only the last image against the first.

For an audit only, stop after scanning. For restoration, pass just the approved source and current image. Every pixel in the selection is replaced. Inspect the exported PNG at the boundary for seams and collateral changes inside the selection. Refine the mask when needed. Report the source, measured change and outside verification. Deliver the PNG through the host's file workflow. Explain that guarantees refer to decoded 8-bit sRGB pixels, excluding metadata and original file encoding.
