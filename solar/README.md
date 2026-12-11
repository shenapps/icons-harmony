# solar

> 在项目中使用 [solar](https://solar-icons.dev) 图标

> 已同步 `v0.0.15` 版本

> `24 × 24` 图标，6 种风格（`bold` / `bold_duotone` / `broken` / `line_duotone` / `linear` / `outline`）

## 安装

```shell
ohpm install @isfk/solar
```

## 使用

```ts
import { BoldDuotoneHeartIcon, SolarIcon } from '@isfk/solar';

@Entry
@Component
struct Index {
  build() {
    Column({ space: 12 }) {
      SolarIcon().width(24).height(24)
      SolarIcon({ icon: BoldDuotoneHeartIcon }).width(24).height(24)
      SolarIcon({ icon: BoldDuotoneHeartIcon, color: Color.Red }).width(24).height(24)
    }
    .height('100%')
    .width('100%')
  }
}
```

图标名常量同时编码了**风格**和图标名：`solar_<风格>_<图标>`，常量名是 `<风格><图标>Icon`。

```ts
import { LinearHeartIcon, OutlineHeartIcon } from '@isfk/solar';

LinearHeartIcon  // 'solar_linear_heart'
OutlineHeartIcon // 'solar_outline_heart'

SolarIcon({ icon: LinearHeartIcon })   // 也可以直接传字符串
```

## 关于颜色

solar 的 svg 里颜色是**硬编码**的（`fill` / `stroke` 都是 `#1C274C`），而且同一个图标里可能
**既有填充路径又有描边路径**（全量 7476 个里 800 个是混合的），所以没有哪个单一手段能全部染对：
`fillColor` 只管填充，`colorFilter` 只管描边。

`SolarIcon` 内部**两个一起挂**，你不需要关心是哪种形态：

```ts
Image($r(`app.media.${this.icon}`))
  .fillColor(this.color)                      // 管填充路径
  .colorFilter(toColorFilter(this.color))     // 管描边路径
```

- `color` 支持 `Color.Black` / `'#FF6699'` / `$r('app.color.xxx')` 等 `ResourceColor`
- 不传 `color` 默认黑色

> 同步脚本会给每个「只有描边、没有填充」的路径补一个 `fill-opacity="0"`。
> 这不是画蛇添足：`fillColor` 会把**每条路径的几何面积**都填上，不补的话纯描边图标会
> 变成实心色块（空心铃铛变成实心铃铛、线框手机变成实心手机）。补上之后两者各司其职。

## 关于 Duotone

`bold_duotone` / `line_duotone` 两种风格的 duotone 效果**不需要额外参数**。

上游的 duotone 是「同一个颜色 + 次级路径半透明」（svg 里写的是 `opacity="0.5"`），
所以整图换色之后自然就是**主色 + 半透明主色**，也就是官方的 duotone 观感：

```ts
SolarIcon({ icon: BoldDuotoneHeartIcon, color: '#3961FB' }).width(24).height(24)
// 主体 #3961FB，次级层是同一个颜色叠 50% 透明度
```

> 例外：`line_duotone` 里有 17 个图标（`Magnifer` 系列、`UFO` 系列、`Satellite`、`ZIP File`）
> 上游用的是**两个不同的硬编码色**（`#1C274C` + `#8E93A6` 灰）。单色模式下这两层会合并成
> 同一个颜色，形状不受影响，只是次级层的明暗对比没有了。

## 风格一览

| 风格 | 常量前缀 | 资源名前缀 | 主体 |
| --- | --- | --- | --- |
| `Bold` | `Bold` | `solar_bold_` | 填充 |
| `Bold-Duotone` | `BoldDuotone` | `solar_bold_duotone_` | 填充 + 半透明次级 |
| `Broken` | `Broken` | `solar_broken_` | 描边 |
| `Line-Duotone` | `LineDuotone` | `solar_line_duotone_` | 描边 + 半透明次级 |
| `Linear` | `Linear` | `solar_linear_` | 描边 |
| `Outline` | `Outline` | `solar_outline_` | 填充 |

完整图标列表见 `Index.ets`（一行一个常量，按字母序）。

## 许可与署名

本包代码 MIT。**图标以 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权，使用时必须署名**：

- Solar Icons Set by [480 Design](https://www.figma.com/community/file/1166831539721848736)
- 维护与新增：[saoudi-h/solar-icons](https://github.com/saoudi-h/solar-icons)

[GitHub地址](https://github.com/shenapps/icons-harmony)
