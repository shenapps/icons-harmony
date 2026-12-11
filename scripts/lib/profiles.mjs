/**
 * profiles.mjs —— 各图标集的配置（引擎 icon-sync.mjs 只管流程，差异全在这里）
 *
 * 每个 profile：
 *   id/label            标识与展示名（决定 node scripts/sync-<id>.mjs）
 *   packageName         npm 包名
 *   tarballSvgDir       tarball 内 svg 所在目录
 *   fromDirSub          --from-dir 时读取的子目录
 *   sizes              允许的尺寸（null = 只有固定尺寸）
 *   styles             风格子目录清单 [{ dir, key }]（可选）。有它时 svg 放在 <tarballSvgDir>/<dir>/ 下，
 *                      --styles 可按 key 过滤，select 会收到 dir
 *   indexHeader        模块 Index.ets 顶部那行组件导出
 *   readmeVersionRe    更新 README「已同步 vX」用的正则（须有 3 个捕获组）
 *   paths/relPaths     默认目录（relPaths 仅用于 --help 展示）
 *   select(file,size,styleDir)  上游文件名 → { resourceName, exportName }；返回 null 表示不要
 *   normalize(text)    每次同步都会执行的内容归一化（可选）
 *   sanitize(text)     仅 --sanitize 时执行（可选）
 *   reportNotes(icons,opts)  报告里追加的提示行（可选）
 */

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pascalIconName } from './icon-sync.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

/** paths → { paths, relPaths }，relPaths 只给 --help 显示用 */
function withRel(paths) {
  const relPaths = {};
  for (const [k, v] of Object.entries(paths)) {
    relPaths[k] = typeof v === 'string' && v.startsWith(ROOT) ? v.slice(ROOT.length + 1) : v;
  }
  return { paths, relPaths };
}

/* ------------------------------------------------------------------ octicons */

export const octicons = {
  id: 'octicons',
  label: 'Octicons',
  packageName: '@primer/octicons',
  tarballSvgDir: 'package/build/svg',
  fromDirSub: 'build/svg',
  sizes: [12, 16, 24],
  indexHeader: `export { OctIcon } from './src/main/ets/components/OctIcon'`,
  readmeVersionRe: /(已同步\s*`v)([\d.]+)(`\s*版本)/,

  ...withRel({
    size: 24,
    mediaDir: join(ROOT, 'octicons/src/main/resources/base/media'),
    indexFile: join(ROOT, 'octicons/Index.ets'),
    readmeFile: join(ROOT, 'octicons/README.md'),
    cacheDir: join(ROOT, '.octicons-cache'),
  }),

  /** `alert-fill-24.svg` → 资源名 `alert_fill_24`、常量 `AlertFillIcon` */
  select(file, size) {
    const m = /^(.+)-(\d+)\.svg$/.exec(file);
    if (!m || Number(m[2]) !== size) return null;
    const base = m[1].replace(/-/g, '_');
    const resourceName = `${base}_${size}`;
    return { resourceName, exportName: pascalIconName(base) };
  },

  normalize: (text) => text,

  /** ArkUI 对 fill="currentColor" / 根节点 fill="none" 的解析不太稳，应急可用（本仓约定不用） */
  sanitize: (text) => text
    .replace(/(<svg\b[^>]*?)\s+fill="(?:none|currentColor)"/, '$1')
    .replace(/\s+fill="currentColor"/g, ''),

  reportNotes(icons, opts) {
    if (opts.flags.has('sanitize')) return [];
    const hits = [...icons.entries()]
      .filter(([, rec]) => /fill="(?:currentColor|none)"/.test(rec.buf.toString('utf8')))
      .map(([name]) => name);
    if (hits.length === 0) return [];
    return [
      `  ℹ ${hits.length} 个图标带 fill="currentColor" / 根节点 fill="none"（官方原样保留，不做改写）：`,
      `    ${hits.slice(0, 12).join(', ')}${hits.length > 12 ? ' …' : ''}`,
      '    这两个图标最终颜色由 ArkUI 解析决定。真机显示异常时可先确认是否出在 fillColor 上',
    ];
  },
};

/* ------------------------------------------------------------------ lucide */

export const lucide = {
  id: 'lucide',
  label: 'lucide',
  packageName: 'lucide-static',
  tarballSvgDir: 'package/icons',
  fromDirSub: 'icons',
  sizes: null, // lucide 只有 24×24
  indexHeader: `export { LucideIcon } from './src/main/ets/components/LucideIcon'`,
  readmeVersionRe: /(已同步\s*`v)([\d.]+)(`\s*版本)/,

  ...withRel({
    size: 24,
    mediaDir: join(ROOT, 'lucide/src/main/resources/base/media'),
    indexFile: join(ROOT, 'lucide/Index.ets'),
    readmeFile: join(ROOT, 'lucide/README.md'),
    cacheDir: join(ROOT, '.lucide-cache'),
  }),

  /**
   * `arrow-down.svg` → 资源名 `lucide_arrow_down`、常量 `ArrowDownIcon`
   *
   * lucide 里 `arrow-down-01` 与 `arrow-down-0-1` 是**两张不同的图标**，
   * 直接 PascalCase 会双变成 `ArrowDown01Icon` 而撞名，所以相邻的纯数字段之间保留一个下划线：
   *   arrow_down_01 → ArrowDown01Icon
   *   arrow_down_0_1 → ArrowDown0_1Icon
   */
  select(file) {
    const m = /^(.+)\.svg$/.exec(file);
    if (!m) return null;
    const segs = m[1].split('-');
    let name = '';
    for (let i = 0; i < segs.length; i++) {
      const numeric = /^[0-9]+$/.test(segs[i]);
      const prevNumeric = i > 0 && /^[0-9]+$/.test(segs[i - 1]);
      const glue = i > 0 && numeric && prevNumeric ? '_' : '';
      name += `${glue}${segs[i].charAt(0).toUpperCase()}${segs[i].slice(1)}`;
    }
    return {
      resourceName: `lucide_${m[1].replace(/-/g, '_')}`,
      exportName: `${name}Icon`,
    };
  },

  /**
   * lucide 是 stroke="currentColor" + fill="none" 的线框图标，需要两处最小归一化：
   *   1. 去掉 <svg> 前的 HTML 许可注释（许可信息在 LICENSE 与 README 里，注释留在 svg 里只是让解析器多担风险）
   *   2. stroke="currentColor" → "#000000"（currentColor 的初始值就是黑，等价；避免渲染器不认 currentColor 时图标全透明）
   * 颜色最终由 LucideIcon 的 colorFilter(SRC_IN) 统一控制，与 stroke 字面值无关。
   */
  normalize: (text) => text
    .replace(/^\s*<!--[\s\S]*?-->\s*/, '')
    .replace(/stroke="currentColor"/g, 'stroke="#000000"'),

  reportNotes() {
    return [
      '  ℹ lucide 适配（两处最小归一化，其余原样）：',
      '    ① 去掉文件头 HTML 许可注释（许可见 LICENSE/README）；② stroke="currentColor" → "#000000"（初始值即黑）',
      '    颜色由 LucideIcon 的 colorFilter(SRC_IN) 控制；真机上若发现描边不显示，先查 colorFilter 是否生效',
    ];
  },
};

/* ------------------------------------------------------------------ solar */

/**
 * solar 有 6 个风格目录，图标名在风格之间**完全重名**（每个风格都是同一批 1246 个名字），
 * 所以风格必须进资源名与导出名，否则 6 张同名图标只能留一张。
 */
const SOLAR_STYLES = [
  { dir: 'Bold', key: 'bold' },
  { dir: 'Bold-Duotone', key: 'bold_duotone' },
  { dir: 'Broken', key: 'broken' },
  { dir: 'Line-Duotone', key: 'line_duotone' },
  { dir: 'Linear', key: 'linear' },
  { dir: 'Outline', key: 'outline' },
];

const SOLAR_STYLE_BY_DIR = new Map(SOLAR_STYLES.map((s) => [s.dir, s.key]));

/** 元素上「真正带颜色的」fill / stroke —— 根节点的 `fill="none"` 不算 */
const FILL_RE = /(?:^|\s)fill="#[0-9A-Fa-f]/;
const STROKE_RE = /(?:^|\s)stroke="#[0-9A-Fa-f]/;

/**
 * `Add Circle.svg` → `add_circle`、`4K.svg` → `4k`、`UFO 2.svg` → `ufo_2`
 *
 * 上游文件名带空格（923 个）、括号、逗号、连字符与数字开头，一律折成下划线。
 * 数字开头靠 `solar_` 前缀解决（鸿蒙资源名必须字母开头）。
 */
function solarSlug(name) {
  return name
    .replace(/[^0-9A-Za-z]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .toLowerCase();
}

/** `bold_duotone` → `BoldDuotone`、`4k` → `4k`（数字开头不强补字母，拼在后面合法） */
function solarPascal(name) {
  return name
    .split('_')
    .map((w) => (w === '' ? '' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join('');
}

/**
 * 分类图标的绘制形态，用于同步报告里的统计（真机行为不靠它区分）。
 * 只看路径上有没有真正带颜色的 `fill=` / `stroke=`（根节点的 `fill="none"` 不算）。
 *
 * 导出是为了单测：这份分类是「哪些图标算混合」的唯一口径，报告里的数字靠它。
 */
export function solarPaint(text) {
  const hasFill = FILL_RE.test(text);
  const hasStroke = STROKE_RE.test(text);
  if (hasStroke && !hasFill) return 'stroke';
  if (hasFill && hasStroke) return 'mixed';
  return 'fill';
}

/**
 * 只允许「叶子形状」标签被加固。
 * `<g>` / `<defs>` / `<clipPath>` / `<svg>` 这类容器一律不碰 —— 容器上挂 `fill-opacity="0"`
 * 会被子元素继承，把子元素的填充一并灭掉。当前上游的 12 个 `<g>` 只带 `clip-path`、
 * 没有 paint，但上游下个版本一旦给 `<g>` 加上 stroke，不限制就会静默坏图。
 */
const LEAF_SHAPE_RE = /^<(?:path|circle|rect|ellipse|line|polyline|polygon)(?=\s|\/|$)/;

export const solar = {
  id: 'solar',
  label: 'Solar',
  packageName: 'solar-icons',
  tarballSvgDir: 'package/src/icons',
  fromDirSub: 'src/icons',
  sizes: null, // solar 只有 24×24
  styles: SOLAR_STYLES,
  indexHeader: `export { SolarIcon } from './src/main/ets/components/SolarIcon'`,
  readmeVersionRe: /(已同步\s*`v)([\d.]+)(`\s*版本)/,

  ...withRel({
    size: 24,
    mediaDir: join(ROOT, 'solar/src/main/resources/base/media'),
    indexFile: join(ROOT, 'solar/Index.ets'),
    readmeFile: join(ROOT, 'solar/README.md'),
    cacheDir: join(ROOT, '.solar-cache'),
  }),

  /**
   * `Bold-Duotone/Heart.svg` → 资源名 `solar_bold_duotone_heart`、常量 `BoldDuotoneHeartIcon`
   *
   * styleDir 是 tar 里风格目录那一段（引擎按 `<tarballSvgDir>/<Style>/<file>.svg` 切出来的）。
   */
  select(file, _size, styleDir) {
    const m = /^(.+)\.svg$/.exec(file);
    if (!m) return null;
    const style = SOLAR_STYLE_BY_DIR.get(styleDir);
    if (!style) return null;
    const slug = solarSlug(m[1]);
    if (!slug) return null;
    return {
      resourceName: `solar_${style}_${slug}`,
      exportName: `${solarPascal(style)}${solarPascal(slug)}Icon`,
    };
  },

  /**
   * 给「只有 stroke、没有 fill」的元素补 `fill-opacity="0"`。
   *
   * 这是整个 solar 模块最关键的一处归一化，原因（Mate / API 26 真机实测）：
   *   ArkUI 的 `Image.fillColor` 只染 fill，而且会把**每条路径的几何面积**都填上 ——
   *   描边路径（`fill` 缺省 / 为 none）会被一起填实，纯描边图标直接变成实心块；
   *   而 `colorFilter` 只染 stroke，对 fill 路径偏偏无效。
   *   两个修饰符一起挂就是唯一能把 fill + stroke 同时染对的办法，剩下的副作用就是误填充。
   *
   * 补 `fill-opacity="0"` 后，描边路径的填充面积变成透明 → `fillColor` 再也填不实它，
   * 而真实填充路径的 `fill` 依旧由 `fillColor` 上色、描边由 `colorFilter` 上色，一次全对。
   * 实测对比：不补 → 混合图标（如 broken_reel_2）变实心圆；补后 → 圆环 + 圆心都正确。
   *
   * 只对叶子形状标签（`path`/`circle`/`rect`/`ellipse`/`line`/`polyline`/`polygon`）生效，
   * `<g>` 这类容器绝不碰（见 `LEAF_SHAPE_RE`）。
   * 安全前提（已逐文件校验）：全量 7476 个 svg 里**没有任何元素同时带 fill 和 stroke**，
   * 也没有 `<g>` 或根 `<svg>` 承载 paint，所以这条规则无歧义。
   * 唯一副作用：同一个 `solar_xxx.svg` 与上游不再逐字节一致（多了这个属性）。
   */
  normalize(text) {
    let out = '';
    let i = 0;
    while (i < text.length) {
      const lt = text.indexOf('<', i);
      if (lt < 0) { out += text.slice(i); break; }
      const gt = text.indexOf('>', lt);
      if (gt < 0) { out += text.slice(i); break; }
      out += text.slice(i, lt);

      let tag = text.slice(lt, gt);
      if (LEAF_SHAPE_RE.test(tag) && STROKE_RE.test(tag) && !FILL_RE.test(tag) && !tag.includes('fill-opacity')) {
        const selfClose = tag.endsWith('/');
        tag = `${tag.replace(/\/$/, '').trimEnd()} fill-opacity="0"${selfClose ? '/' : ''}`;
      }
      out += tag;
      i = gt;
    }
    return out;
  },

  reportNotes(icons, opts) {
    const names = [...icons.entries()];
    const kinds = { fill: 0, stroke: 0, mixed: 0 };
    let dim = 0;
    let dual = 0;
    for (const [, rec] of names) {
      const text = rec.buf.toString('utf8');
      kinds[solarPaint(text)]++;
      if (/ opacity="/.test(text)) dim++;
      if (/#8E93A6/.test(text)) dual++;
    }
    const notes = [
      '  ℹ solar 适配（两处，其余原样）：',
      '    ① 文件名折成鸿蒙资源名（空格/括号/逗号/连字符 → `_`，数字开头靠 `solar_` 前缀）',
      '    ② 给「只有 stroke、没有 fill」的元素补 `fill-opacity="0"`：ArkUI 的 fillColor 会把',
      '       每条路径的几何面积都填上，不补会让线框图标变实心块（真机实测，见 AGENTS.md）',
      '    svg 里 fill/stroke 硬编码 #1C274C，运行时由 SolarIcon 的 fillColor + colorFilter 一起覆盖',
      `    绘制形态：纯填充 ${kinds.fill} / 纯描边 ${kinds.stroke} / 混合 ${kinds.mixed}`,
      `    duotone 靠 svg 自带的 opacity（${dim} 个图标）自动呈现“主色 + 半透明主色”`,
    ];
    if (dual > 0) {
      notes.push(
        `    ⚠ ${dual} 个图标用两个硬编码色（#1C274C + #8E93A6），单色模式下次级层次会合并`,
      );
    }
    if (opts.flags.has('sanitize')) notes.push('    ⚠ 用了 --sanitize，本仓约定不用，脚本产物会与上游不一致');
    return notes;
  },
};
