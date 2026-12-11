import { SolarIcon } from '@isfk/solar';

/**
 * solar 组件真机验收页（用 SolarIcon 组件本体）。
 * 覆盖：六风格一致性 / 传色 / 纯描边不误填充 / duotone 层级 / 双硬编码色 /
 *       混合图标误填充风险（上次验收出问题的就是这批）/ clipPath。
 */

const STYLE_ICONS: string[] = [
  'solar_bold_heart',
  'solar_bold_duotone_heart',
  'solar_broken_heart',
  'solar_line_duotone_heart',
  'solar_linear_heart',
  'solar_outline_heart',
];
const STYLE_LABELS: string[] = ['Bold', 'Bold-Duo', 'Broken', 'Line-Duo', 'Linear', 'Outline'];

const COLORS: ResourceColor[] = [Color.Black, Color.Red, '#FF6699', '#3961FB', '#00B578'];
const COLOR_LABELS: string[] = ['黑', 'Red', 'FF6699', '3961FB', '00B578'];

const PAINT_ICONS: string[] = [
  'solar_linear_bell',
  'solar_broken_bell',
  'solar_outline_bell',
  'solar_linear_heart',
];
const PAINT_LABELS: string[] = ['linear bell 描边', 'broken bell 描边', 'outline bell 填充', 'linear heart 填充'];

const DUAL_ICONS: string[] = [
  'solar_line_duotone_magnifer',
  'solar_line_duotone_ufo',
  'solar_line_duotone_satellite',
  'solar_line_duotone_zip_file',
];
const DUAL_LABELS: string[] = ['Magnifer', 'UFO', 'Satellite', 'ZIP File'];

/** 上一轮验收里变成实心块的混合图标，重点看这一排 */
const MIXED_ICONS: string[] = [
  'solar_linear_call_medicine',
  'solar_broken_moon_stars',
  'solar_outline_star_fall',
  'solar_linear_people_nearby',
  'solar_linear_clipboard_heart',
  'solar_line_duotone_sale',
  'solar_line_duotone_bedside_table_2',
  'solar_broken_reel_2',
];
const MIXED_LABELS: string[] = ['call', 'moon', 'star', 'people', 'clip', 'sale', 'table', 'reel'];

const CLIP_ICONS: string[] = [
  'solar_linear_smartphone_update',
  'solar_linear_gamepad_old',
  'solar_broken_restart',
  'solar_broken_route',
];
const CLIP_LABELS: string[] = ['Smartphone', 'Gamepad', 'Restart', 'Route'];

const SAMPLE_ICONS: string[] = [
  'solar_bold_duotone_4k',
  'solar_bold_duotone_armchair_2',
  'solar_bold_duotone_battery_low',
  'solar_bold_duotone_bookmark_square',
  'solar_bold_duotone_cart_3',
  'solar_bold_duotone_check_circle',
  'solar_bold_duotone_cloud_sun',
  'solar_bold_duotone_cup_star',
  'solar_bold_duotone_fire_minimalistic',
  'solar_bold_duotone_gallery_send',
  'solar_bold_duotone_heart_pulse_2',
  'solar_bold_duotone_list_cross',
  'solar_bold_duotone_map_point',
  'solar_bold_duotone_monitor_camera',
  'solar_bold_duotone_play_circle',
  'solar_bold_duotone_reel',
  'solar_bold_duotone_skirt',
  'solar_bold_duotone_stars_1',
  'solar_bold_duotone_temperature',
  'solar_bold_duotone_watch_round',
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
      .margin({ top: 8 })
  }

  @Builder
  cell(icon: string, label: string, color: ResourceColor, size: number) {
    Column({ space: 3 }) {
      SolarIcon({ icon: icon, color: color }).width(size).height(size)
      Text(label)
        .fontSize(8)
        .fontColor('#888888')
        .maxLines(1)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
    }
    .width(60)
  }

  build() {
    Scroll() {
      Column({ space: 6 }) {
        Text('Solar 真机验收')
          .fontSize(19)
          .fontWeight(FontWeight.Bold)
          .width('100%')

        this.title('① 六风格 · 同色（应全部一致）')
        Row({ space: 2 }) {
          ForEach(STYLE_ICONS, (icon: string, i: number) => {
            this.cell(icon, STYLE_LABELS[i], '#3961FB', 32)
          }, (icon: string) => `a${icon}`)
        }

        this.title('② Bold-Duotone × 5 色')
        Row({ space: 2 }) {
          ForEach(COLORS, (c: ResourceColor, i: number) => {
            this.cell('solar_bold_duotone_heart', COLOR_LABELS[i], c, 32)
          }, (c: ResourceColor, i: number) => `b${i}`)
        }

        this.title('③ 纯描边不误填充（bell 必须空心）')
        Row({ space: 2 }) {
          ForEach(PAINT_ICONS, (icon: string, i: number) => {
            this.cell(icon, PAINT_LABELS[i], Color.Red, 32)
          }, (icon: string) => `c${icon}`)
        }

        this.title('④ Duotone 层级（88px）')
        Row({ space: 22 }) {
          this.cell('solar_bold_duotone_heart', 'Bold-Duo 黑', Color.Black, 88)
          this.cell('solar_line_duotone_heart', 'Line-Duo 蓝', '#3961FB', 88)
        }

        this.title('⑤ 双硬编码色图标')
        Row({ space: 2 }) {
          ForEach(DUAL_ICONS, (icon: string, i: number) => {
            this.cell(icon, DUAL_LABELS[i], '#3961FB', 32)
          }, (icon: string) => `d${icon}`)
        }

        this.title('⑥ 混合图标（上次变实心块的那批，现在应正常）')
        Row({ space: 2 }) {
          ForEach(MIXED_ICONS, (icon: string, i: number) => {
            this.cell(icon, MIXED_LABELS[i], Color.Black, 34)
          }, (icon: string) => `e${icon}`)
        }
        Row({ space: 2 }) {
          ForEach(MIXED_ICONS, (icon: string, i: number) => {
            this.cell(icon, MIXED_LABELS[i], '#3961FB', 34)
          }, (icon: string) => `f${icon}`)
        }

        this.title('⑦ 含 clipPath 的图标')
        Row({ space: 2 }) {
          ForEach(CLIP_ICONS, (icon: string, i: number) => {
            this.cell(icon, CLIP_LABELS[i], Color.Black, 40)
          }, (icon: string) => icon)
        }

        this.title('⑧ bold_duotone 抽样 20 个')
        Flex({ wrap: FlexWrap.Wrap }) {
          ForEach(SAMPLE_ICONS, (icon: string) => {
            SolarIcon({ icon: icon, color: '#1C274C' }).width(28).height(28).margin(6)
          }, (icon: string) => icon)
        }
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
