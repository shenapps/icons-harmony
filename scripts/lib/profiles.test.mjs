#!/usr/bin/env node
/**
 * profiles.test.mjs —— 同步脚本里「纯函数」的单测（零依赖，跑 node --test scripts/）
 *
 * 为什么只测这几个：`select()` 的命名规则、`paint()` 的分类、`normalize()` 的 SVG 归一化，
 * 这三处是 solar 正确性的全部承重墙，而且都是「改一个字符就静默坏图」的类型 ——
 * 脚本跑通、构建成功、check-har 全绿都拦不住（它们只校验数量与元数据）。
 *
 * 真机行为不在单测范围（ArkUI 的 fillColor/colorFilter 语义只能上真机验，见 AGENTS.md）。
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

import { lucide, octicons, solar, solarPaint } from './profiles.mjs';

/* ------------------------------------------------------------ solar 命名 */

test('solar 命名：空格 / 括号 / 逗号 / 连字符 / 数字开头', () => {
  const cases = [
    // [上游文件名, 风格目录, 期望资源名, 期望常量名]
    ['4K.svg', 'Bold', 'solar_bold_4k', 'Bold4kIcon'],
    ['Add Circle.svg', 'Bold', 'solar_bold_add_circle', 'BoldAddCircleIcon'],
    ['UFO 2.svg', 'Line-Duotone', 'solar_line_duotone_ufo_2', 'LineDuotoneUfo2Icon'],
    ['Add Circle (1),.svg', 'Bold', 'solar_bold_add_circle_1', 'BoldAddCircle1Icon'],
    ['Access-Control.svg', 'Linear', 'solar_linear_access_control', 'LinearAccessControlIcon'],
    ['Adhesive Plaster 2.svg', 'Bold-Duotone', 'solar_bold_duotone_adhesive_plaster_2', 'BoldDuotoneAdhesivePlaster2Icon'],
  ];
  for (const [file, dir, resourceName, exportName] of cases) {
    assert.deepEqual(solar.select(file, 24, dir), { resourceName, exportName }, file);
  }
});

test('solar 命名：不认识的风格目录 / 非 svg 一律返回 null', () => {
  assert.equal(solar.select('Heart.svg', 24, 'Solid'), null);
  assert.equal(solar.select('Heart.svg', 24, null), null);
  assert.equal(solar.select('Heart.svg', 24, 'Bold-Duotone/嵌套'), null);
  assert.equal(solar.select('README.md', 24, 'Bold'), null);
});

/* ------------------------------------------------------------ 绘制形态分类 */

test('solar 绘制形态：fill / stroke / mixed', () => {
  assert.equal(solarPaint('<path d="M0 0" fill="#1C274C"/>'), 'fill');
  assert.equal(solarPaint('<path d="M0 0" stroke="#1C274C"/>'), 'stroke');
  assert.equal(
    solarPaint('<path d="M0 0" fill="#1C274C"/><path d="M1 1" stroke="#1C274C"/>'),
    'mixed',
  );
});

test('solar 绘制形态：根节点 fill="none" 不算填充', () => {
  const svg = '<svg width="24" fill="none"><path d="M0 0" stroke="#1C274C"/></svg>';
  assert.equal(solarPaint(svg), 'stroke');
});

/* ------------------------------------------------------------ normalize */

const N = (s) => solar.normalize(s);

test('normalize：叶子形状带 stroke → 补 fill-opacity="0"', () => {
  assert.equal(N('<path d="M0 0" stroke="#1C274C"/>'), '<path d="M0 0" stroke="#1C274C" fill-opacity="0"/>');
  assert.equal(N('<circle cx="1" cy="1" r="1" stroke="#1C274C"/>'), '<circle cx="1" cy="1" r="1" stroke="#1C274C" fill-opacity="0"/>');
});

test('normalize：<g> 容器绝不加固（否则子元素填充被子节点继承清零）', () => {
  const svg = '<g stroke="#1C274C"><path d="M0 0" fill="#1C274C"/></g>';
  assert.equal(N(svg), svg, '给 <g> 挂 fill-opacity="0" 会把子元素的 fill 一起灭掉');
});

test('normalize：不动有自己填充的元素 / 没有描边的元素 / 根 svg', () => {
  for (const svg of [
    '<path d="M0 0" fill="#1C274C"/>',
    '<path d="M0 0" fill="#1C274C" stroke="#1C274C"/>',
    '<svg width="24" fill="none" viewBox="0 0 24 24"/>',
    '<defs><clipPath id="c"><rect x="0" y="0" width="1" height="1"/></clipPath></defs>',
  ]) {
    assert.equal(N(svg), svg);
  }
});

test('normalize：幂等（已经带 fill-opacity 的不再叠加）', () => {
  const once = N('<path d="M0 0" stroke="#1C274C"/>');
  assert.equal(N(once), once);
  assert.equal(once.match(/fill-opacity/g).length, 1);
});

test('normalize：多元素混排只命中该命中的那个', () => {
  const svg = '<svg fill="none"><path d="A" fill="#1C274C"/><path d="B" stroke="#1C274C"/></svg>';
  assert.equal(
    N(svg),
    '<svg fill="none"><path d="A" fill="#1C274C"/><path d="B" stroke="#1C274C" fill-opacity="0"/></svg>',
  );
});

/* ------------------------------------------------------------ 产物一致性 */

test('solar 产物：Index.ets 常量与实际 svg 一一对应，且资源名合法', () => {
  const index = readFileSync(solar.paths.indexFile, 'utf8');
  const names = [...index.matchAll(/^export const \w+ = '([^']+)'$/gm)].map((m) => m[1]);
  const files = readdirSync(solar.paths.mediaDir)
    .filter((f) => f.endsWith('.svg'))
    .map((f) => f.slice(0, -'.svg'.length));

  assert.ok(names.length > 0, 'Index.ets 里没解析到常量，正则或文件格式变了');
  assert.deepEqual([...names].sort(), [...files].sort(), 'Index.ets 与 media 目录不一一对应');

  for (const name of names) {
    assert.match(name, /^[a-z][a-z0-9_]*$/, `${name} 不是合法的鸿蒙资源名`);
    assert.ok(name.length <= 100, `${name} 超过 100 字符`);
  }
});

/* ------------------------------------------------------------ 另外两套不回归 */

test('octicons 命名未受影响（含尺寸过滤）', () => {
  assert.deepEqual(octicons.select('alert-fill-24.svg', 24), {
    resourceName: 'alert_fill_24',
    exportName: 'AlertFillIcon',
  });
  assert.equal(octicons.select('alert-fill-16.svg', 24), null, '非目标尺寸应被跳过');
});

test('lucide 相邻数字段消歧仍生效（两张不同图标不能撞名）', () => {
  const a = lucide.select('arrow-down-01.svg', 24, null);
  const b = lucide.select('arrow-down-0-1.svg', 24, null);
  assert.equal(a.resourceName, 'lucide_arrow_down_01');
  assert.equal(b.resourceName, 'lucide_arrow_down_0_1');
  assert.notEqual(a.exportName, b.exportName);
});
