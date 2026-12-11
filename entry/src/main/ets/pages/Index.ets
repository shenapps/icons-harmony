import { SolarIcon } from '@isfk/solar';

/**
 * 验证 SolarIcon 的 ColorFilter memo 与容错：
 *   ① 同一颜色 24 个图标 → 应全部正确着色（缓存命中不能串色）
 *   ② 换一个颜色 12 个 → 命中新缓存
 *   ③ Resource 形式（$r）→ 走不缓存分支，仍然正确
 *   ④ 颜色在相邻格子来回切换 → 每次都必须是当前格子的颜色（缓存不能返回旧 filter）
 *   ⑤ 传错类型的资源给 color → 应退回黑色而不是崩溃
 */

const SAME_PINK: string[] = [
  'solar_bold_heart', 'solar_bold_duotone_heart', 'solar_linear_heart', 'solar_outline_heart',
  'solar_broken_heart', 'solar_line_duotone_heart', 'solar_bold_star', 'solar_linear_bell',
  'solar_broken_bell', 'solar_outline_bell', 'solar_bold_user', 'solar_linear_user',
];

const SAME_BLUE: string[] = [
  'solar_bold_cart_3', 'solar_linear_cart_3', 'solar_outline_cart_3', 'solar_broken_cart_3',
  'solar_bold_play_circle', 'solar_linear_play_circle', 'solar_bold_reel', 'solar_broken_reel_2',
  'solar_linear_reel_2', 'solar_bold_moon_stars', 'solar_broken_moon_stars', 'solar_outline_star_fall',
];

@Entry
@Component
struct Index {
  @Builder
  title(text: string) {
    Text(text)
      .fontSize(13)
      .fontWeight(FontWeight.Medium)
      .fontColor('#333333')
      .width('100%')
      .margin({ top: 12 })
  }

  build() {
    Scroll() {
      Column({ space: 4 }) {
        Text('ColorFilter memo 验证')
          .fontSize(19)
          .fontWeight(FontWeight.Bold)
          .width('100%')
        Text('每一格的形状与颜色都必须是它自己该有的那个')
          .fontSize(10)
          .fontColor('#888888')
          .width('100%')

        this.title('① 同一颜色 #E91E63 × 12（缓存命中）')
        Flex({ wrap: FlexWrap.Wrap }) {
          ForEach(SAME_PINK, (icon: string) => {
            SolarIcon({ icon: icon, color: '#E91E63' }).width(32).height(32).margin(5)
          }, (icon: string) => `a${icon}`)
        }

        this.title('② 换颜色 Color.Blue × 12')
        Flex({ wrap: FlexWrap.Wrap }) {
          ForEach(SAME_BLUE, (icon: string) => {
            SolarIcon({ icon: icon, color: Color.Blue }).width(32).height(32).margin(5)
          }, (icon: string) => `b${icon}`)
        }

        this.title('③ $r 形式（不缓存分支）— 深色卡片上的白图标')
        Row({ space: 10 }) {
          SolarIcon({ icon: 'solar_bold_heart', color: $r('app.color.start_window_background') })
            .width(40).height(40)
          SolarIcon({ icon: 'solar_linear_bell', color: $r('app.color.start_window_background') })
            .width(40).height(40)
          SolarIcon({ icon: 'solar_broken_reel_2', color: $r('app.color.start_window_background') })
            .width(40).height(40)
        }
        .padding(10)
        .backgroundColor('#333333')

        this.title('④ 相邻格子来回换色（缓存不能返回旧 filter）')
        Row({ space: 6 }) {
          SolarIcon({ icon: 'solar_bold_star', color: Color.Red }).width(40).height(40)
          SolarIcon({ icon: 'solar_bold_star', color: '#00B578' }).width(40).height(40)
          SolarIcon({ icon: 'solar_bold_star', color: Color.Red }).width(40).height(40)
          SolarIcon({ icon: 'solar_bold_star', color: '#FF6699' }).width(40).height(40)
          SolarIcon({ icon: 'solar_bold_star', color: Color.Red }).width(40).height(40)
          SolarIcon({ icon: 'solar_bold_star', color: '#3961FB' }).width(40).height(40)
        }

        this.title('⑤ 传错类型的资源（应退回黑色，不白屏）')
        Row({ space: 10 }) {
          SolarIcon({ icon: 'solar_bold_heart', color: $r('app.string.module_desc') })
            .width(40).height(40)
          SolarIcon({ icon: 'solar_bold_heart', color: '#3961FB' })
            .width(40).height(40)
        }
        Text('右格是正常蓝，左格若为黑色说明容错生效；若整页空白说明 build() 抛了出去')
          .fontSize(9)
          .fontColor('#888888')
          .width('100%')
      }
      .width('100%')
      .padding(14)
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Color.White)
  }
}
