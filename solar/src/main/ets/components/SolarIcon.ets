import { ColorMetrics } from '@kit.ArkUI';
import { common2D, drawing } from '@kit.ArkGraphics2D';

/**
 * solar 图标（24×24，6 种风格：bold / bold_duotone / broken / line_duotone / linear / outline）。
 *
 * ## 为什么两个修饰符都要挂
 *
 * solar 的 svg 颜色硬编码为 `#1C274C`，而且一个图标里可能既有 fill 路径又有 stroke 路径
 * （全量 7476 个里 800 个是混合的）。ArkUI 没有哪个单一修饰符能同时管住两边 —— 真机实测（API 26）：
 *
 * | 修饰符 | 染 fill | 染 stroke |
 * | --- | --- | --- |
 * | `fillColor` | ✓ | ✗ |
 * | `colorFilter(SRC_IN)` | ✗ | ✓ |
 * | `ImageRenderMode.Template` / `currentColor` 归一化 | 改变不了这个二分 | |
 *
 * 所以两个一起挂：`fillColor` 管填充，`colorFilter` 管描边。
 *
 * ## 为什么不会误填充
 *
 * `fillColor` 还有第二个坑：它会把**每条路径的几何面积**都填上，描边路径也会被填成实心块
 * （`fill="none"`、`ImageRenderMode.Template`、`currentColor` 全都拦不住）。
 * 同步脚本已经在每个只有 stroke 的元素上补了 `fill-opacity="0"`，把这些面积变成透明，
 * 于是填充路径只由 `fillColor` 上色、描边路径只由 `colorFilter` 上色，一次全对。
 * 这部分由脚本保证，组件不需要知道图标是哪一种形态。
 *
 * ## duotone 是白送的
 *
 * 上游的次级层就是「同色 + `opacity="0.5"`」。两个修饰符都只换 RGB、保留 alpha，
 * 所以换色后自然是「主色 + 半透明主色」，正是官方的 duotone 观感，不需要额外参数。
 */
function toColorFilter(color: ResourceColor): drawing.ColorFilter {
  const m: ColorMetrics = ColorMetrics.resourceColor(color);
  const c: common2D.Color = {
    alpha: m.alpha,
    red: m.red,
    green: m.green,
    blue: m.blue,
  };
  return drawing.ColorFilter.createBlendModeColorFilter(c, drawing.BlendMode.SRC_IN);
}

@ComponentV2
export struct SolarIcon {
  @Param icon: string = 'solar_bold_duotone_heart'
  @Param color: ResourceColor = Color.Black

  build() {
    Image($r(`app.media.${this.icon}`))
      .fillColor(this.color)
      .colorFilter(toColorFilter(this.color))
      .objectFit(ImageFit.Contain)
  }
}

@Preview
@Component
struct SolarIconPreview {
  build() {
    Row({ space: 12 }) {
      SolarIcon({ icon: 'solar_bold_duotone_heart' })
        .width(40)
        .height(40)
      SolarIcon({ icon: 'solar_line_duotone_heart', color: Color.Red })
        .width(40)
        .height(40)
      SolarIcon({ icon: 'solar_linear_bell', color: '#FF6699' })
        .width(40)
        .height(40)
      SolarIcon({ icon: 'solar_outline_heart', color: Color.Blue })
        .width(40)
        .height(40)
    }
    .justifyContent(FlexAlign.Center)
    .width('100%')
    .height('100%')
  }
}
