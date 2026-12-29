# Phase 0：旧版 `motion-cards` 初版审计与基因清创报告

> 审计对象：`C:\Users\39609\.gemini\config\skills\motion-cards`（共 10 张旧卡 + 底层工具）  
> 审计目标：诊断导致整体“系统架构松散、部分镜头像 PPT/硬编码”的根因，明确【归档待升维】与【直接淘汰】清单，建立 `openmotion-cards` v1.0 统一基准。

## 一、核心架构与体验病灶诊断

1. **缺乏单源令牌（Tokens）与强契约 Schema**：旧版每张卡自行在文件顶部定义死常数、颜色与帧数，没有 `tokens/physics.json` / `timing.json` / `palette.json`，更没有 `schemas/shot.schema.json` 与自动化静态拦截脚本。
2. **双画幅支持残缺（桌面死坐标严重）**：旧版 10 张卡中有 4 张（`crash-zoom-ui-focus`、`cursor-bento-flyover`、`terminal-3d-flythrough`、`type-filter-spotlight`）仅支持 `16:9`，且大量使用写死的 `1920×1080` 像素坐标，无法安全迁移至 `9:16` 竖屏。
3. **缺少可复用的结构级原语**：旧版底层只有零散的 `look.tsx` / `polish.tsx` 函数，缺少统一的 `MotionStage`（四拍呼吸舞台）、`MaskReveal`（4 模遮罩显影）、`CameraRig`（速度模糊 + 2.5D 相机 + 希区柯克变焦）原语层，导致新镜头写起来重复繁琐且风格漂移。
4. **缺少 100 词体系与自动路由**：旧版只有 10 张孤立卡片，没有覆盖 10 大动效维度的标准词库、批次节奏（S→A→B）与基于脚本场景的自动匹配索引。
5. **缺少 5 关键帧自动化 QA 门禁**：旧版仅有单帧冒烟截图，没有 `0% / 20% / 50% / 85% / 100%` 全过程抽检联系表，难以在开发期发现“起势僵硬、中段裁切、落定死停”问题。

## 二、旧版 10 张卡片逐项处置清单

| 旧版卡名 | 处置 | 对应新词库编号 | 体检结论与升维方向 |
|---|---|---|---|
| `fibrous-paper-tear` | 归档 `legacy_v0/` 待升维 | `M095` 撕纸拼贴定格 | 动效细节最扎实，后续升维接入 `tokens/` 与新 `CameraRig`。 |
| `hairline-slit-reveal` | 归档 `legacy_v0/` 待升维 | `M008` 门缝视窗穿越 | 暖纸活字节奏好，后续用 `<MaskReveal mode="aperture">` 重构。 |
| `slider-before-after-scrub` | 归档 `legacy_v0/` 待升维 | `M084` 双屏前后对比 | 双速拉杆手感不错，后续接入 `physics.json` 与四拍节奏。 |
| `crash-zoom-ui-focus` | 归档 `legacy_v0/` 待升维 | `M082` 焦点放大镜跟拍 | 逻辑清晰但桌面死坐标严重，必须按 `useMotionStage()` 重写双画幅。 |
| `cursor-bento-flyover` | 归档 `legacy_v0/` 待升维 | `M081` 光标自动演示 | 仅 16:9，后续拆解为响应式双画幅产品演示镜头。 |
| `type-filter-spotlight` | 归档 `legacy_v0/` 待升维 | `M087` 搜索框打字筛选 | 交互创意好但仅 16:9，后续纳入 Batch 11 升维。 |
| `fracture-glitch-poster` | **直接淘汰** | `M044`（后续重做） | 视觉噪杂过重、色板偏花哨，不符合克制高质感原则。 |
| `grain-dissolve-outro` | **直接淘汰** | `M097`（后续重做） | 渲染开销大、结构松散，后续用轻盈光门徽标收尾替代。 |
| `reticle-outline-reveal` | **直接淘汰** | `M014`（后续重做） | 科幻 HUD 味过重，套用场景窄。 |
| `terminal-3d-flythrough` | **直接淘汰** | `M088`（后续重做） | 仅 16:9 且信息密度失控，可读性差。 |

## 三、确立的新一代工程基准

- **统一运行底座**：Remotion 4 + React 18 + TypeScript 5 + 原生 Canvas 2D + 解析物理弹簧/贝塞尔内核。
- **双画幅原生标准**：
  - `16:9`：`1920 × 1080`，四周 `8%` 视觉安全边距。
  - `9:16`：`1080 × 1920`，避开短视频平台 UI 遮挡区（`top: 180px, bottom: 340px, left: 64px, right: 160px`）。
- **帧率与时长无关**：基准 `30fps`，原生兼容 `60fps`，所有时间线走四拍归一化比例 `{ anticipate: 0.15, hero: 0.40, hold: 0.30, exit: 0.15 }`。
- **默认品牌视觉基调**：`editorial-sage`（暖纸 `#FAF8F5` + 墨黑 `#1F2421` + 深鼠尾草绿 `#2F5D50` + 陶土红 `#C86D51`），配 `obsidian-studio` 与 `porcelain-saas` 两套克制主题。
