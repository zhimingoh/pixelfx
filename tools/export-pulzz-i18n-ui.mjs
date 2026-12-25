#!/usr/bin/env node
// 一键导出推箱子（PulzzGame）中 / 英 / 日 / 韩 四语言 UI 特效透明序列帧图集 + JSON 元数据 + 预览接触表。
// 用法：
//   node tools/export-pulzz-i18n-ui.mjs
//   node tools/export-pulzz-i18n-ui.mjs --preset reward --out records/exports/pulzz-ui

import { join } from "node:path";
import { ROOT, loadEffect, renderFrames, contactSheet, spriteSheet, save } from "./lib/fxlib.mjs";

const args = process.argv.slice(2);
let outBase = join(ROOT, "records", "exports", "pulzz-ui");
let stagePreset = "clear";
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--out" && args[i + 1]) outBase = args[++i];
  if (args[i] === "--preset" && args[i + 1]) stagePreset = args[++i];
}

const LANGS = ["zh", "en", "ja", "ko"];

const JOBS = [
  {
    id: "ui/stage-clear",
    folder: "stage-clear",
    namePrefix: "fx_stage_clear",
    optionsFor: (lang) => ({ lang, preset: stagePreset, hold: true }),
  },
  {
    id: "ui/cover-logo-loop",
    folder: "cover-logo-loop",
    namePrefix: "fx_cover_logo",
    optionsFor: (lang) => ({ lang }),
  },
];

for (const job of JOBS) {
  const fx = await loadEffect(job.id);
  for (const lang of LANGS) {
    const r = renderFrames(fx, { options: job.optionsFor(lang) });
    const dir = join(outBase, job.folder, lang);
    const baseName = `${job.namePrefix}_${lang}`;
    const sheet = spriteSheet(fx, r, baseName);
    const pngPath = save(join(dir, `${baseName}.png`), sheet.png);
    const jsonPath = save(join(dir, `${baseName}.json`), JSON.stringify(sheet.json, null, 2));
    const contactPath = save(join(dir, "contact.png"), contactSheet(fx, r, { max: 16 }));
    console.log(`[${job.folder}/${lang}] ${r.n} frames (${r.w}x${r.h} @ ${r.fps}fps) -> ${pngPath}`);
    void jsonPath;
    void contactPath;
  }
}
