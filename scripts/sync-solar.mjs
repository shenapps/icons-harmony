#!/usr/bin/env node
/**
 * sync-solar.mjs —— 同步 solar 图标（solar-icons，6 种风格 × 1246 个 24×24 图标）
 * 配置在 lib/profiles.mjs，引擎在 lib/icon-sync.mjs。
 * 用法：node scripts/sync-solar.mjs --help
 */

import { runIconSync } from './lib/icon-sync.mjs';
import { solar } from './lib/profiles.mjs';

process.exitCode = await runIconSync(solar, process.argv.slice(2));
