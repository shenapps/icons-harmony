# ChangeLog

# v1.0.0 Release

v1.0.0 发布，同步 solar-icons `v0.0.15`，6 种风格（`bold` / `bold_duotone` / `broken` / `line_duotone` / `linear` / `outline`）共 `7476` 个图标，每个风格 `1246` 个。着色方案按真机实测结果实现：`fillColor` 管填充 + `colorFilter(SRC_IN)` 管描边，并对每个只描边的路径补 `fill-opacity="0"` 归一化（涉及 `3676` 个文件），避免描边图标被误填成实心块；duotone 靠上游自带的 `opacity` 层级自动呈现。组件内置按颜色的 ColorFilter 缓存（网格/列表里避免重复重建）与解析失败退黑容错。图标以 CC BY 4.0 授权，署名义见 `LICENSE` 与 `README.md`。
