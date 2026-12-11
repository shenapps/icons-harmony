#!/usr/bin/env node
/**
 * watch-publish.mjs —— 轮询 ohpm 包文档，等新版本过审上架
 *
 * 为什么不用 `/ohpm/<包>/<版本>` 那个端点：它对**所有**版本都返回 404（含早已上架的），
 * 不能当判据。唯一可靠的是包文档 `https://ohpm.openharmony.cn/ohpm/<包>`：
 *   - dist-tags.latest  → registry 当前对外的最新版
 *   - versions[版本]    → 该版本是否真的上架（审核期这里还没有）
 * 所以「目标版本出现」只认 versions 里的键，同时顺手核对 size / fileNum / integrity。
 *
 * 用法：
 *   node scripts/watch-publish.mjs                              # 盯 lucide 当前源码版本，60s 一轮
 *   node scripts/watch-publish.mjs --pkg octicons --version 1.0.6
 *   node scripts/watch-publish.mjs --once                       # 只查一次（脚本里/CI 用）
 *   node scripts/watch-publish.mjs --interval 30 --timeout 120   # 30s 一轮，最多盯 2 小时
 *
 * 退出码：0 = 目标版本已上架 / 1 = 出错（包不存在等）/ 2 = --once 时尚未上架，或 --timeout 到期 / 130 = Ctrl-C
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRY = 'https://ohpm.openharmony.cn/ohpm';
const MODULES = ['lucide', 'octicons', 'solar'];

const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : fallback;
};

const pkg = opt('--pkg', 'lucide');

if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`
  node scripts/watch-publish.mjs [选项]

    --pkg <lucide|octicons|solar>   要盯的包，默认 lucide
    --version <x.y.z>        目标版本，默认取 <包>/oh-package.json5 里的 version
    --interval <秒>          轮询间隔，默认 60（不小于 5）
    --timeout <分钟>         最多盯多久，默认 0 = 不设上限
    --once                   只查一次就退出（适合脚本/CI）
    --json / -q              安静模式，只输出错误与结果
    -h, --help               看这份帮助

  判定：只认包文档 https://ohpm.openharmony.cn/ohpm/<包> 的 versions 键
  （/ohpm/<包>/<版本> 端点对所有版本都返回 404，不能用）。
  退出码：0 = 已上架 / 1 = 参数或读文件出错 / 2 = 未上架或 --timeout 到期 / 130 = Ctrl-C
`);
  process.exit(0);
}
if (!MODULES.includes(pkg)) {
  console.error(`--pkg 只支持：${MODULES.join(' / ')}`);
  process.exit(1);
}

const srcPkgPath = join(ROOT, pkg, 'oh-package.json5');
let srcPkg;
try {
  srcPkg = JSON.parse(readFileSync(srcPkgPath, 'utf8'));
} catch (e) {
  console.error(`读不到 ${srcPkgPath}：${e.message}`);
  process.exit(1);
}
const version = opt('--version', srcPkg.version);
const intervalMs = Math.max(5, Number(opt('--interval', '60')) || 60) * 1000;
const timeoutMin = Number(opt('--timeout', '0')) || 0;
const once = argv.includes('--once');
const quiet = argv.includes('--json') ? true : argv.includes('-q');

const harPath = join(ROOT, pkg, 'build/default/outputs/default', `${pkg}.har`);
const localSize = existsSync(harPath) ? statSync(harPath).size : 0;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toLocaleTimeString('zh-CN', { hour12: false });

/** macOS 弹一条通知，失败就当没这一步 */
function notify(title, body) {
  if (process.platform !== 'darwin') return;
  try {
    execFileSync('osascript', ['-e', `display notification ${JSON.stringify(body)} with title ${JSON.stringify(title)}`], { stdio: 'ignore' });
  } catch {
    /* 通知失败不影响主流程 */
  }
}

/** 拉一次包文档；失败返回 { error } */
async function fetchDoc() {
  const url = `${REGISTRY}/${srcPkg.name}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30_000), headers: { accept: 'application/json' } });
    if (!res.ok) return { error: `HTTP ${res.status}` };
    const doc = await res.json();
    if (!doc || typeof doc !== 'object') return { error: '响应不是 JSON 对象' };
    return { doc };
  } catch (e) {
    return { error: e.name === 'TimeoutError' ? '请求超时' : e.message };
  }
}

/** 把 registry 上的大小与本地 HAR 对一下，对不上就提醒「可能发的不是这份」 */
function describeSize(remoteSize) {
  if (!remoteSize) return '（未知）';
  if (!localSize) return `${remoteSize} 字节`;
  if (remoteSize === localSize) return `${remoteSize} 字节（与本地 HAR 一致）`;
  return `${remoteSize} 字节，本地 HAR 是 ${localSize} 字节 → 发的可能不是这份产物`;
}

/** 判定 + 打印 */
function report(doc, waitedMs) {
  const versions = doc.versions && typeof doc.versions === 'object' ? doc.versions : {};
  const latest = doc['dist-tags']?.latest ?? '（未知）';
  const hit = versions[version];
  const known = Object.keys(versions).sort();
  const waited = `${Math.round(waitedMs / 1000)}s`;

  if (!hit) {
    if (!quiet) {
      console.log(`  ${stamp()}  等 ${waited.padStart(6)}  latest=${latest}  目标 ${version} 未上架（已知 ${known.length} 个：${known.join(', ')}）`);
    }
    return { ok: false, latest, versions: known };
  }

  const size = hit.size ?? 0;
  const sizeNote = describeSize(size);
  if (!quiet) {
    console.log(`\n  ✓ ${srcPkg.name}@${version} 已上架（等了 ${waited}）\n`);
    console.log(`    latest      ${latest}`);
    console.log(`    大小        ${sizeNote}`);
    console.log(`    文件数      ${hit.fileNum ?? '（未知）'}`);
    console.log(`    integrity   ${hit.dist?.integrity ?? '（未知）'}`);
    console.log(`    tarball     ${hit.dist?.tarball ?? '（未知）'}`);
    console.log('');
  }
  return { ok: true, latest, versions: known, entry: hit };
}

const started = Date.now();
let rounds = 0;

const onSigint = () => {
  const waited = Math.round((Date.now() - started) / 1000);
  console.log(`\n  已停止，共等了 ${waited}s（${rounds} 轮）。目标 ${version} 仍未上架。\n`);
  process.exit(130);
};
process.on('SIGINT', onSigint);

if (!quiet) {
  console.log(`\n  盯 ${srcPkg.name}@${version} 过审上架`);
  console.log(`  来源    ${REGISTRY}/${srcPkg.name}`);
  console.log(`  间隔    ${intervalMs / 1000}s${timeoutMin ? `，上限 ${timeoutMin} 分钟` : '，不设上限（Ctrl-C 停）'}`);
  if (localSize) console.log(`  本地    ${harPath.replace(`${ROOT}/`, '')}  ${localSize} 字节`);
  console.log('');
}

for (;;) {
  rounds += 1;
  const { doc, error } = await fetchDoc();
  let result = { ok: false };

  if (error) {
    if (!quiet) console.log(`  ${stamp()}  第 ${rounds} 轮请求失败：${error}（下一轮重试）`);
  } else {
    result = report(doc, Date.now() - started);
    if (result.ok) {
      if (!quiet) console.log(`  下一步：消费方把依赖升到 ^${version} 后 ohpm install\n`);
      notify(`ohpm 上架成功`, `${srcPkg.name}@${version} 已过审`);
      process.exit(0);
    }
  }

  if (once) process.exit(2);

  if (timeoutMin && Date.now() - started >= timeoutMin * 60_000) {
    console.log(`\n  到上限 ${timeoutMin} 分钟仍未见 ${version} 上架，先退出（可缩短 --interval 或去个人中心看审核状态）\n`);
    process.exit(2);
  }

  await sleep(intervalMs);
}
