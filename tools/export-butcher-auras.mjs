#!/usr/bin/env node
// Export custom/butcher-elite-aura and custom/butcher-boss-aura into PartyGame:
//   1. Raw frame sequences + provenance JSON + crop.json -> Unity/Assets/ArtSource/PixelEffect/ButcherAura/
//   2. Unity-ready 6x6 compact atlases + PixelEffectSequenceAsset + .meta -> Unity/Assets/Bundles/PixelEffects/ButcherAura/
//   3. High-contrast side-by-side comparison preview PNG -> brain directory

import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  createFrame,
  clearFrame,
  createFx,
  composite,
  painterFor,
  drawActor,
  stockActor,
  backdrop,
  actorAlphaOf,
} from "../src/core/index.js";
import { loadEffect, edgeFade, canvas, upscale } from "./lib/fxlib.mjs";
import { encodePNG } from "./lib/png.mjs";

const PARTYGAME_ROOT = "D:\\AppCenter\\PartyGame";
const ARTSOURCE_ROOT = join(PARTYGAME_ROOT, "Unity", "Assets", "ArtSource", "PixelEffect", "ButcherAura");
const BUNDLES_ROOT = join(PARTYGAME_ROOT, "Unity", "Assets", "Bundles", "PixelEffects", "ButcherAura");
const PREVIEW_OUT =
  "C:\\Users\\Admin\\.t3\\userdata\\providers\\antigravity\\e4d159578bfd4c4da9949167df4730be5445e9008f07cc8bcea17d4f34238ecc\\antigravity-acp\\brain\\1ca685f6-5012-485d-a45c-c348259d0afa\\butcher_aura_comparison_preview.png";

const SEQUENCE_SCRIPT_GUID = "adca8f9c8daf6314091f938c8ee668c2";
const PPU = 16;

const TARGETS = [
  {
    fxId: "custom/butcher-elite-aura",
    baseName: "butcher_elite_aura",
    label: "Elite Aura (Amber-Gold & Violet Spark)",
  },
  {
    fxId: "custom/butcher-boss-aura",
    baseName: "butcher_boss_aura",
    label: "Boss Aura (Crimson & Dark-Violet Hellfire)",
  },
];

function stableGuid(key) {
  return createHash("md5").update(`partygame:butcher-aura:${key}`).digest("hex");
}

function stableSignedInt64(key) {
  const buf = createHash("sha256").update(`partygame:sprite-id:${key}`).digest();
  const val = buf.readBigInt64LE(0);
  return val === 0n ? 1n : val;
}

function writeFolderMeta(dirPath, guidKey) {
  const meta = [
    "fileFormatVersion: 2",
    `guid: ${stableGuid(guidKey)}`,
    "folderAsset: yes",
    "DefaultImporter:",
    "  externalObjects: {}",
    "  userData: ",
    "  assetBundleName: ",
    "  assetBundleVariant: ",
    "",
  ].join("\n");
  writeFileSync(dirPath + ".meta", meta, "utf8");
}

function renderSplitLayers(fx) {
  const { meta } = fx;
  const [W, H] = meta.size;
  const [OX, OY] = meta.origin;
  const fps = meta.fps;
  const n = Math.max(1, Math.round(meta.duration * fps));
  const bg = backdrop("ground", W, H, OY);
  const actor = stockActor();

  const inst = createFx(fx.mod, { x: OX, y: OY });
  const frontFrame = createFrame(W, H);
  const backFrame = createFrame(W, H);
  const previewFrame = createFrame(W, H);

  const frontFrames = [];
  const backFrames = [];
  const previewFrames = [];

  for (let i = 0; i < n; i++) {
    if (i > 0) inst.update(1 / fps);

    clearFrame(frontFrame);
    clearFrame(backFrame);
    clearFrame(previewFrame);

    inst.draw(backFrame, "back");
    inst.draw(frontFrame, "front");

    inst.draw(previewFrame, "back");
    drawActor(
      painterFor(previewFrame).place(OX, OY, false),
      actor,
      actorAlphaOf(fx.mod, inst.t % meta.duration, inst.options),
    );
    inst.draw(previewFrame, "front");

    edgeFade(backFrame);
    edgeFade(frontFrame);
    edgeFade(previewFrame);

    frontFrames.push(composite(frontFrame, new Uint8ClampedArray(W * H * 4), null));
    backFrames.push(composite(backFrame, new Uint8ClampedArray(W * H * 4), null));
    previewFrames.push(composite(previewFrame, new Uint8ClampedArray(W * H * 4), bg));
  }

  return { W, H, OX, OY, fps, n, frontFrames, backFrames, previewFrames };
}

function packAtlas(frames, w, h) {
  const n = frames.length;
  const cols = Math.ceil(Math.sqrt(n));
  const rows = Math.ceil(n / cols);
  const atlasW = cols * w;
  const atlasH = rows * h;
  const rgba = new Uint8ClampedArray(atlasW * atlasH * 4);

  const rects = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const x = col * w;
    // Top-down PNG row for row 0 is y=0, which corresponds to Unity bottom-left y = (rows - 1 - row) * h
    const pngY = row * h;
    const unityY = (rows - 1 - row) * h;

    const src = frames[i];
    for (let sy = 0; sy < h; sy++) {
      const dstOff = ((pngY + sy) * atlasW + x) * 4;
      const srcOff = sy * w * 4;
      rgba.set(src.subarray(srcOff, srcOff + w * 4), dstOff);
    }

    rects.push({ x, unityY, pngY, w, h });
  }

  return { cols, rows, atlasW, atlasH, rgba, rects };
}

function buildAtlasMetaYaml({ atlasGuid, effectId, rects, pivotUnityX, pivotUnityY, maxTexSize = 2048 }) {
  const spritesLines = [];
  const nameFileIdLines = [];
  const fileIds = [];

  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    const spriteName = `${effectId}_frame_${String(i).padStart(4, "0")}`;
    const spriteGuid = stableGuid(`sprite:${spriteName}`);
    const internalId = stableSignedInt64(spriteName).toString();
    fileIds.push(internalId);

    spritesLines.push(
      `    - serializedVersion: 2`,
      `      name: ${spriteName}`,
      `      rect:`,
      `        serializedVersion: 2`,
      `        x: ${r.x}`,
      `        y: ${r.unityY}`,
      `        width: ${r.w}`,
      `        height: ${r.h}`,
      `      alignment: 9`,
      `      pivot: {x: ${pivotUnityX.toFixed(6)}, y: ${pivotUnityY.toFixed(6)}}`,
      `      border: {x: 0, y: 0, z: 0, w: 0}`,
      `      customData: `,
      `      outline: []`,
      `      physicsShape: []`,
      `      tessellationDetail: -1`,
      `      bones: []`,
      `      spriteID: ${spriteGuid}`,
      `      internalID: ${internalId}`,
      `      vertices: []`,
      `      indices: `,
      `      edges: []`,
      `      weights: []`,
    );
    nameFileIdLines.push(`      ${spriteName}: ${internalId}`);
  }

  const yaml = [
    "fileFormatVersion: 2",
    `guid: ${atlasGuid}`,
    "TextureImporter:",
    "  internalIDToNameTable: []",
    "  externalObjects: {}",
    "  serializedVersion: 13",
    "  mipmaps:",
    "    mipMapMode: 0",
    "    enableMipMap: 0",
    "    sRGBTexture: 1",
    "    linearTexture: 0",
    "    fadeOut: 0",
    "    borderMipMap: 0",
    "    mipMapsPreserveCoverage: 0",
    "    alphaTestReferenceValue: 0.5",
    "    mipMapFadeDistanceStart: 1",
    "    mipMapFadeDistanceEnd: 3",
    "  bumpmap:",
    "    convertToNormalMap: 0",
    "    externalNormalMap: 0",
    "    heightScale: 0.25",
    "    normalMapFilter: 0",
    "    flipGreenChannel: 0",
    "  isReadable: 0",
    "  streamingMipmaps: 0",
    "  streamingMipmapsPriority: 0",
    "  vTOnly: 0",
    "  ignoreMipmapLimit: 0",
    "  grayScaleToAlpha: 0",
    "  generateCubemap: 6",
    "  cubemapConvolution: 0",
    "  seamlessCubemap: 0",
    "  textureFormat: 1",
    `  maxTextureSize: ${maxTexSize}`,
    "  textureSettings:",
    "    serializedVersion: 2",
    "    filterMode: 0",
    "    aniso: 1",
    "    mipBias: 0",
    "    wrapU: 1",
    "    wrapV: 1",
    "    wrapW: 1",
    "  nPOTScale: 0",
    "  lightmap: 0",
    "  compressionQuality: 50",
    "  spriteMode: 2",
    "  spriteExtrude: 1",
    "  spriteMeshType: 1",
    "  alignment: 9",
    `  spritePivot: {x: ${pivotUnityX.toFixed(6)}, y: ${pivotUnityY.toFixed(6)}}`,
    `  spritePixelsToUnits: ${PPU}`,
    "  spriteBorder: {x: 0, y: 0, z: 0, w: 0}",
    "  spriteGenerateFallbackPhysicsShape: 1",
    "  alphaUsage: 1",
    "  alphaIsTransparency: 1",
    "  spriteTessellationDetail: -1",
    "  textureType: 8",
    "  textureShape: 1",
    "  singleChannelComponent: 0",
    "  flipbookRows: 1",
    "  flipbookColumns: 1",
    "  maxTextureSizeSet: 0",
    "  compressionQualitySet: 0",
    "  textureFormatSet: 0",
    "  ignorePngGamma: 0",
    "  applyGammaDecoding: 0",
    "  swizzle: 50462976",
    "  cookieLightType: 0",
    "  platformSettings:",
    "  - serializedVersion: 4",
    "    buildTarget: DefaultTexturePlatform",
    `    maxTextureSize: ${maxTexSize}`,
    "    resizeAlgorithm: 0",
    "    textureFormat: -1",
    "    textureCompression: 0",
    "    compressionQuality: 50",
    "    crunchedCompression: 0",
    "    allowsAlphaSplitting: 0",
    "    overridden: 0",
    "    ignorePlatformSupport: 0",
    "    androidETC2FallbackOverride: 0",
    "    forceMaximumCompressionQuality_BC6H_BC7: 0",
    "  - serializedVersion: 4",
    "    buildTarget: Standalone",
    `    maxTextureSize: ${maxTexSize}`,
    "    resizeAlgorithm: 0",
    "    textureFormat: -1",
    "    textureCompression: 0",
    "    compressionQuality: 50",
    "    crunchedCompression: 0",
    "    allowsAlphaSplitting: 0",
    "    overridden: 0",
    "    ignorePlatformSupport: 0",
    "    androidETC2FallbackOverride: 0",
    "    forceMaximumCompressionQuality_BC6H_BC7: 0",
    "  - serializedVersion: 4",
    "    buildTarget: WebGL",
    `    maxTextureSize: ${maxTexSize}`,
    "    resizeAlgorithm: 0",
    "    textureFormat: 48",
    "    textureCompression: 1",
    "    compressionQuality: 50",
    "    crunchedCompression: 0",
    "    allowsAlphaSplitting: 0",
    "    overridden: 1",
    "    ignorePlatformSupport: 0",
    "    androidETC2FallbackOverride: 0",
    "    forceMaximumCompressionQuality_BC6H_BC7: 0",
    "  spriteSheet:",
    "    serializedVersion: 2",
    "    sprites:",
    ...spritesLines,
    "    outline: []",
    "    customData: ",
    "    physicsShape: []",
    "    bones: []",
    "    spriteID: ",
    "    internalID: 0",
    "    vertices: []",
    "    indices: ",
    "    edges: []",
    "    weights: []",
    "    secondaryTextures: []",
    "    spriteCustomMetadata:",
    "      entries: []",
    "    nameFileIdTable:",
    ...nameFileIdLines,
    "  mipmapLimitGroupName: ",
    "  pSDRemoveMatte: 0",
    "  userData: ",
    "  assetBundleName: ",
    "  assetBundleVariant: ",
    "",
  ].join("\n");

  return { yaml, fileIds };
}

function buildSequenceAssetYaml({ effectId, sourceAssetPath, fps, loop, w, h, atlasGuid, fileIds }) {
  const frameRefs = fileIds.map((id) => `  - {fileID: ${id}, guid: ${atlasGuid}, type: 3}`);
  return [
    "%YAML 1.1",
    "%TAG !u! tag:unity3d.com,2011:",
    "--- !u!114 &11400000",
    "MonoBehaviour:",
    "  m_ObjectHideFlags: 0",
    "  m_CorrespondingSourceObject: {fileID: 0}",
    "  m_PrefabInstance: {fileID: 0}",
    "  m_PrefabAsset: {fileID: 0}",
    "  m_GameObject: {fileID: 0}",
    "  m_Enabled: 1",
    "  m_EditorHideFlags: 0",
    `  m_Script: {fileID: 11500000, guid: ${SEQUENCE_SCRIPT_GUID}, type: 3}`,
    `  m_Name: ${effectId}`,
    "  m_EditorClassIdentifier: Unity.HotFix::Hotfix.PixelEffects.PixelEffectSequenceAsset",
    `  EffectId: ${effectId}`,
    "  Category: ButcherAura",
    `  SourceAssetPath: ${sourceAssetPath}`,
    `  DefaultFps: ${fps}`,
    `  DefaultLoop: ${loop ? 1 : 0}`,
    `  CanvasWidth: ${w}`,
    `  CanvasHeight: ${h}`,
    `  PixelsPerUnit: ${PPU}`,
    "  Frames:",
    ...frameRefs,
    "",
  ].join("\n");
}

function buildAssetMetaYaml(assetGuid) {
  return [
    "fileFormatVersion: 2",
    `guid: ${assetGuid}`,
    "NativeFormatImporter:",
    "  externalObjects: {}",
    "  mainObjectFileID: 11400000",
    "  userData: ",
    "  assetBundleName: ",
    "  assetBundleVariant: ",
    "",
  ].join("\n");
}

function exportLayer({ fxId, effectId, label, layer, frames, W, H, OX, OY, fps }) {
  const pivotUnityX = OX / W;
  const pivotUnityY = 1.0 - OY / H;

  // 1. ArtSource raw sequence + provenance JSON + crop.json
  const artDir = join(ARTSOURCE_ROOT, effectId);
  mkdirSync(artDir, { recursive: true });
  writeFolderMeta(artDir, `artsource-dir:${effectId}`);

  for (let i = 0; i < frames.length; i++) {
    const png = encodePNG(W, H, frames[i]);
    writeFileSync(join(artDir, `frame${String(i).padStart(4, "0")}.png`), png);
  }

  const atlas = packAtlas(frames, W, H);
  const provenanceJson = {
    frames: atlas.rects.map((r, i) => ({
      filename: `${effectId}_${String(i).padStart(4, "0")}`,
      frame: { x: r.x, y: r.pngY, w: r.w, h: r.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: W, h: H },
      sourceSize: { w: W, h: H },
      duration: Math.round(1000 / fps),
    })),
    meta: {
      app: "pixelfx",
      image: `${effectId}_atlas.png`,
      size: { w: atlas.atlasW, h: atlas.atlasH },
      pixelfx: {
        id: fxId,
        layer,
        fps,
        loop: true,
        frames: frames.length,
        frameSize: [W, H],
        pivot: [OX, OY],
        columns: atlas.cols,
        rows: atlas.rows,
        rotated: false,
      },
    },
  };
  writeFileSync(join(artDir, `${effectId}.json`), JSON.stringify(provenanceJson, null, 2) + "\n", "utf8");

  const cropMeta = {
    effect: fxId,
    folder: effectId,
    layer,
    label,
    sourceSize: [atlas.atlasW, atlas.atlasH],
    crop: { x: 0, y: 0, width: W, height: H },
    frameSize: [W, H],
    pivot: [OX, OY],
    pivotUnity: [Number(pivotUnityX.toFixed(6)), Number(pivotUnityY.toFixed(6))],
    pivotOriginal: [OX, OY],
    fps,
    loop: true,
    frames: frames.length,
  };
  writeFileSync(join(artDir, "crop.json"), JSON.stringify(cropMeta, null, 2) + "\n", "utf8");

  // 2. Bundles Unity-ready compact atlas + .meta + PixelEffectSequenceAsset + .meta
  const bundleDir = join(BUNDLES_ROOT, effectId);
  mkdirSync(bundleDir, { recursive: true });
  writeFolderMeta(bundleDir, `bundle-dir:${effectId}`);

  const atlasGuid = stableGuid(`atlas:${effectId}`);
  const assetGuid = stableGuid(`asset:${effectId}`);
  const atlasPath = join(bundleDir, `${effectId}_atlas.png`);
  const assetPath = join(bundleDir, `${effectId}.asset`);

  writeFileSync(atlasPath, encodePNG(atlas.atlasW, atlas.atlasH, atlas.rgba));
  const { yaml: atlasMetaYaml, fileIds } = buildAtlasMetaYaml({
    atlasGuid,
    effectId,
    rects: atlas.rects,
    pivotUnityX,
    pivotUnityY,
  });
  writeFileSync(atlasPath + ".meta", atlasMetaYaml, "utf8");

  const sequenceAssetYaml = buildSequenceAssetYaml({
    effectId,
    sourceAssetPath: `Assets/ArtSource/PixelEffect/ButcherAura/${effectId}`,
    fps,
    loop: true,
    w: W,
    h: H,
    atlasGuid,
    fileIds,
  });
  writeFileSync(assetPath, sequenceAssetYaml, "utf8");
  writeFileSync(assetPath + ".meta", buildAssetMetaYaml(assetGuid), "utf8");

  return {
    ...cropMeta,
    effectId,
    bundleAssetPath: `Assets/Bundles/PixelEffects/ButcherAura/${effectId}/${effectId}.asset`,
    bundleAtlasPath: `Assets/Bundles/PixelEffects/ButcherAura/${effectId}/${effectId}_atlas.png`,
    atlasSize: [atlas.atlasW, atlas.atlasH],
    grid: [atlas.cols, atlas.rows],
    pixelsPerUnit: PPU,
  };
}

function buildComparisonPreview(renderedList) {
  // Show 4 evenly spaced keyframes (0, 9, 18, 27) at 2x nearest-neighbor upscale for Elite vs Boss
  const scale = 2;
  const sampleIndices = [0, 9, 18, 27];
  const pad = 16;
  const headerH = 32;
  const rowLabelH = 22;
  const cellW = 144 * scale; // 288
  const cellH = 128 * scale; // 256

  const totalW = pad + sampleIndices.length * (cellW + pad);
  const totalH = headerH + renderedList.length * (rowLabelH + cellH + pad) + pad;
  const c = canvas(totalW, totalH, [16, 15, 22, 255]);

  c.text("PARTYGAME BUTCHER AURA VFX COMPARISON  |  ELITE VS BOSS  |  36F @ 24FPS LOOP", pad, 10, 2, [245, 232, 196]);

  renderedList.forEach((item, rowIdx) => {
    const rowY = headerH + rowIdx * (rowLabelH + cellH + pad);
    const titleColor = rowIdx === 0 ? [255, 212, 92] : [255, 112, 118];
    c.text(
      `${item.baseName.toUpperCase()}  |  ${item.W}x${item.H}  |  ORIGIN [${item.OX},${item.OY}]  |  ${item.label.toUpperCase()}`,
      pad,
      rowY + 4,
      2,
      titleColor,
    );

    sampleIndices.forEach((fi, colIdx) => {
      const cx = pad + colIdx * (cellW + pad);
      const cy = rowY + rowLabelH;
      // Dark panel border
      c.rect(cx - 1, cy - 1, cellW + 2, cellH + 2, [48, 44, 62, 255]);
      c.rect(cx, cy, cellW, cellH, [20, 19, 28, 255]);

      const up = upscale(item.previewFrames[fi], item.W, item.H, scale);
      const ox = cx + Math.floor((cellW - item.W * scale) / 2);
      const oy = cy + Math.floor((cellH - item.H * scale) / 2);
      c.paste(up, item.W * scale, item.H * scale, ox, oy);
      c.text(`F${String(fi).padStart(2, "0")}`, cx + 6, cy + 6, 2, [185, 182, 200]);
    });
  });

  writeFileSync(PREVIEW_OUT, c.png());
}

async function main() {
  mkdirSync(ARTSOURCE_ROOT, { recursive: true });
  mkdirSync(BUNDLES_ROOT, { recursive: true });
  writeFolderMeta(ARTSOURCE_ROOT, "artsource-root:ButcherAura");
  writeFolderMeta(BUNDLES_ROOT, "bundles-root:ButcherAura");

  const manifestEntries = [];
  const previewList = [];

  for (const target of TARGETS) {
    const fx = await loadEffect(target.fxId);
    const r = renderSplitLayers(fx);
    previewList.push({ ...target, ...r });

    for (const [layerName, frames] of [
      ["front", r.frontFrames],
      ["back", r.backFrames],
    ]) {
      const effectId = `${target.baseName}_${layerName}`;
      const entry = exportLayer({
        fxId: target.fxId,
        effectId,
        label: `${target.label} (${layerName})`,
        layer: layerName,
        frames,
        W: r.W,
        H: r.H,
        OX: r.OX,
        OY: r.OY,
        fps: r.fps,
      });
      manifestEntries.push(entry);
      console.log(
        `Exported ${effectId}: ${r.n} frames (${r.W}x${r.H}), atlas ${entry.atlasSize[0]}x${entry.atlasSize[1]} (${entry.grid[0]}x${entry.grid[1]}), pivotUnity=(${entry.pivotUnity[0]}, ${entry.pivotUnity[1]})`,
      );
    }
  }

  const manifest = {
    batch: "ButcherAura",
    effectCount: manifestEntries.length,
    frameCount: manifestEntries.reduce((s, e) => s + e.frames, 0),
    effects: manifestEntries,
  };
  writeFileSync(join(ARTSOURCE_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");
  writeFileSync(join(BUNDLES_ROOT, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", "utf8");

  buildComparisonPreview(previewList);
  console.log(`Saved comparison preview -> ${PREVIEW_OUT}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
