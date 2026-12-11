#!/usr/bin/env node
/**
 * check-har.mjs —— 拆 HAR 核对产物，发版前最后一道断言
 *
 * 为什么需要它：HAR 里少一个文件，构建照样 SUCCESSFUL，坑要到消费方才炸。
 * 典型两例：
 *   1. 缺 ets/sourceMaps.map → 消费方 debug 构建打
 *      "WARN Property 'sourceMapsPath' not found in '@isfk/xxx'"，依赖内部堆栈映射不回源码
 *      （hvigor 的 byte-code-har-utils.js 按「<包根>/ets/sourceMaps.map 是否存在」决定要不要带 sourceMapsPath）；
 *      根因是 ProcessHarArtifacts.shouldPackSourceMaps 默认取 isDebug()，release 构建不会打包它，
 *      必须靠 build-profile.json5 的 arkOptions.packSourceMap: true 显式打开。
 *   2. 混进 .DS_Store / 版本号还是旧版 / repository 还是旧仓库名 —— 都是构建缓存骗人。
 *
 * 用法：
 *   node scripts/check-har.mjs                 # 两个模块都查（HAR 不存在则跳过并提示）
 *   node scripts/check-har.mjs --pkg lucide    # 只查一个
 *   node scripts/check-har.mjs --har path.har  # 查指定 HAR（模块名从 oh-package.json5 反推）
 *   node scripts/check-har.mjs --json
 *
 * 退出码：0 = 全部通过 / 1 = 有断言失败
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const REPO_URL = 'https://github.com/shenapps/icons-harmony';

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const opt = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

const MODULES = ['lucide', 'octicons', 'solar'];

/* ------------------------------------------------------------ HAR 读取工具 */

/** HAR 是 gzip + tar 的 package/... 布局，`unzip` 打不开，用 tar 读 */
const listHar = (har) => execFileSync('tar', ['-tzf', har], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter(Boolean);

const readHarMember = (har, member) =>
  execFileSync('tar', ['-xzOf', har, member], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

/** 读 json5 用于模块源码（本仓 oh-package.json5 都是合法 JSON，保持零依赖） */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/* ---------------------------------------------------------------- 断言 */

function checkHar(moduleName, har) {
  const checks = [];
  const add = (name, ok, detail) => checks.push({ name, ok, detail });

  const srcPkg = readJson(join(ROOT, moduleName, 'oh-package.json5'));
  const expectedSvg = (readFileSync(join(ROOT, moduleName, 'Index.ets'), 'utf8').match(/^export const/gm) || []).length;

  const entries = listHar(har);
  const has = (re) => entries.some((e) => re.test(e));

  // 1. 字节码本体
  add('ets/modules.abc', has(/^package\/ets\/modules\.abc$/), '字节码 HAR 的入口');

  // 2. sourceMaps.map —— 本次修复的主角，必须与 modules.abc 同目录
  add(
    'ets/sourceMaps.map',
    has(/^package\/ets\/sourceMaps\.map$/),
    '缺失 → 消费方 debug 构建报 "Property \'sourceMapsPath\' not found"；检查 build-profile.json5 的 arkOptions.packSourceMap 与是否用 buildMode=release 构建',
  );

  // 3. 图标资源数 == Index.ets 常量数（少一张就是同步漏了或被 prune 了）
  const svgCount = entries.filter((e) => /^package\/src\/main\/resources\/base\/media\/.*\.svg$/.test(e)).length;
  add('svg 数量', svgCount === expectedSvg, `${svgCount} 个 svg / Index.ets ${expectedSvg} 个常量`);

  // 4. macOS 垃圾与调试残留
  const junk = entries.filter((e) => /(^|\/)\.DS_Store$|(^|\/)\._/.test(e));
  add('无 .DS_Store', junk.length === 0, junk.length ? junk.join(', ') : '干净');

  // 5. 包元数据
  let pkg = null;
  try {
    pkg = JSON.parse(readHarMember(har, 'package/oh-package.json5'));
  } catch {
    add('package/oh-package.json5', false, '读不到或不是合法 JSON');
  }
  if (pkg) {
    add('name', pkg.name === srcPkg.name, `${pkg.name}（期望 ${srcPkg.name}）`);
    add('version', pkg.version === srcPkg.version,
      `${pkg.version}（源码 ${srcPkg.version}）${pkg.version === srcPkg.version ? '' : ' → 版本号没同步或用了旧缓存，改完 oh-package.json5 必须重新构建'}`);
    add('debug:false', pkg.metadata?.debug === false,
      `metadata.debug = ${pkg.metadata?.debug}${pkg.metadata?.debug === false ? '' : ' → 别用 buildMode=debug 打发布包'}`);
    add('byteCodeHar', pkg.metadata?.byteCodeHar === true, `metadata.byteCodeHar = ${pkg.metadata?.byteCodeHar}`);
    add('author 对象', typeof pkg.author === 'object' && pkg.author !== null,
      `author = ${JSON.stringify(pkg.author)}${typeof pkg.author === 'object' ? '' : ' → 字符串会被 ohpm 以 400 拒'}`);
    add('repository', pkg.repository === REPO_URL,
      `${pkg.repository}${pkg.repository === REPO_URL ? '' : `（期望 ${REPO_URL}）→ 多半是改名前的构建缓存`}`);
  }

  return {
    module: moduleName,
    har: har.replace(`${ROOT}/`, ''),
    size: existsSync(har) ? statSync(har).size : 0,
    ok: checks.every((c) => c.ok),
    checks,
  };
}

/* ---------------------------------------------------------------- 主流程 */

const onlyPkg = opt('--pkg');
const onlyHar = opt('--har');

let targets;
if (onlyHar) {
  const har = resolve(onlyHar);
  if (!existsSync(har)) {
    console.error(`HAR 不存在：${har}`);
    process.exit(1);
  }
  // 从包内元数据反推模块名，只影响「期望的 svg / 常量数」对照哪份源码
  const name = JSON.parse(readHarMember(har, 'package/oh-package.json5')).name || '';
  const moduleName = onlyPkg || MODULES.find((m) => name === `@isfk/${m}`) || basename(dirname(har));
  targets = [[moduleName, har]];
} else {
  const mods = onlyPkg ? MODULES.filter((m) => m === onlyPkg) : MODULES;
  if (mods.length === 0) {
    console.error(`--pkg 只支持：${MODULES.join(' / ')}`);
    process.exit(1);
  }
  targets = mods.map((m) => [m, join(ROOT, m, 'build/default/outputs/default', `${m}.har`)]);
}

const results = [];
for (const [moduleName, har] of targets) {
  if (!existsSync(har)) {
    results.push({ module: moduleName, har: har.replace(`${ROOT}/`, ''), ok: false, missing: true, checks: [] });
    continue;
  }
  results.push(checkHar(moduleName, har));
}

if (json) {
  console.log(JSON.stringify({ ok: results.every((r) => r.ok), results }, null, 2));
} else {
  for (const r of results) {
    console.log(`\n  ${r.har}\n`);
    if (r.missing) {
      console.log(`  ✗ 文件不存在 → 先跑 assembleHar（本模块未构建过属正常）`);
      continue;
    }
    console.log(`  ${r.size.toLocaleString()} 字节\n`);
    for (const c of r.checks) console.log(`  ${c.ok ? '✓' : '✗'} ${c.name.padEnd(20)} ${c.detail}`);
    console.log('');
  }
  const failed = results.filter((r) => !r.ok);
  console.log(failed.length === 0 ? '  ✓ 全部通过，可以发布\n' : `  ✗ ${failed.length} 个 HAR 未通过断言，别发\n`);
}

process.exitCode = results.every((r) => r.ok) ? 0 : 1;
