---
name: openmotion-cards
description: Open-source Remotion procedural motion cards & AI Agent Skill powered by 100 curated viral motion terms (M001-M100), single-source physics/timing/palette tokens, Anti-Slop enforcement, and automated 5-frame QA gates. Use when creating short-form or long-form creator videos, product demos, kinetic typography, SaaS showcases, transitions, data storytelling, or forging new shots from the 100-term registry in batches of 5. 开源程序化动效镜头卡系统与 AI 技能：内置 100 个爆款动效词（M001-M100）、8 套物理曲线令牌、Anti-Slop 反平庸门禁、双画幅安全区与 5 关键帧抽检，适用于产品宣传片、知识口播、SaaS 演示、转场节奏、数据叙事与微批次扩库。
---

# openmotion-cards：高质感程序化动效与 AI Skill

基于 **Remotion + 原生 Canvas 2D + 解析物理弹簧/贝塞尔内核** 的开源动效系统。单源维护 `tokens/`、`primitives/`、`schemas/shot.schema.json` 与 `registry.json`（全量 100 爆款词 `M001–M100`，按 `S → A → B` 分为 20 个微批次）。

## 核心美学定位与三拍定版节奏铁律

> **最高创作铁律（Director's Mandate）**：
> *"You are the director, motion designer, engineer and sound designer of ONE 10-second motion-design film. The goal is the most classic, yet most stunning form of this style — award-shortlist / high-end commercial quality. A clean, template-looking result is a fail."*
>
> **必读规范**：编写或修改任何镜头前，必须先阅读同目录下的 [`QUALITY_PLAYBOOK.md`](./QUALITY_PLAYBOOK.md)（零抖动 5 条物理红线 + 7 条导演级质感法则 + 60fps 时间归一化铁律）。

- **风格基准**：克制、有物理重量、层次分明、拒绝廉价模板与 PPT 感；一屏一个主角，屏幕上严禁出现曲线公式、`QA 分数`、实时倍率等开发者调试文案。
- **产出规格基准（全库 60fps 超丝滑）**：
  - **单镜头卡**：默认 **`60fps`**，保持 `3.6s–4.5s` 方便剪辑，原生 **`16:9 + 9:16` 双画幅**。
- **字重与字体基准（本地 SIL OFL 商用字体库）**：统一使用离线预加载的免费可商用字体族（`OM Display Sans` / `OM Sans SC` / `OM Serif` 正体+斜体 / `OM Mono`）与 `FONT_WEIGHTS`（大标题 `760` / 标题 `700` / 眉标 `600` / 正文 `450`，**严禁 `900` 假粗体**）。
- **三拍定版节奏（非转场镜头默认，推荐总时长 `3.6s–4.5s`）**：
  - `anticipate` **约 12–15%**：建立秩序、短横线先行或微蓄力。
  - `hero` **约 35–40%**：主角完成“起势 → 错峰出手 → `settle` 约 2% 轻过冲落座”（`t <= 0.54` 全部落定）。
  - `hold` **约 45–50%（直至最后一帧 `t = 1.00`）**：主文字与前景卡片 **100% 零像素锁死定版停留（卸除 3D `perspective` 与多余 `transform`，不拉幕关闭、不留退场开关）**，呼吸感只存在于 `MotionStage` 背景层，方便剪辑直接切镜。仅专门的“转场类镜头”维持同向甩出交接。
- **层次硬要求**：每个独立镜头至少包含 **3 层**（景深氛围底场 + 核心主体动效 + 修饰/引导/颗粒层）。
- **双画幅原生适配**：所有坐标与字号基于 `useMotionStage()` 返回的 `unit` 与 `contentRect` 计算（`16:9` 留 8% 边距，`9:16` 自动避开顶 180px / 底 340px / 左 64px / 右 160px 平台遮挡区）。

## Anti-Slop 10 条硬性红线（与 `npm run validate` 联动拦截）

1. **禁用默认 `linear` 缓动**（连续流光/跑马灯等装饰除外），统一从 `tokens/physics.json` 调用 `evalToken()`。
2. **禁用整块纯 `opacity: 0 → 1` 淡入**作为主入场；改用 `BaselineMaskText`、`MaskReveal`（`wipe`/`aperture`/`split-axis`）或 3D 浮升。非转场镜头默认停在完整定版画面直至结尾（禁用强行光圈收拢关闭）。
- **配色架构（规则化 2/3/4/5 色）**：严禁使用死纯黑 `#000000` 大底或高饱和荧光彩虹渐变；所有颜色必须来自 `tokens/palette.json`（内置 **12 套抗压缩色盘**，覆盖双色极简 / 三色商业主力 / 四色双轨对比 / 五色多维看板），通过 `recommendPalette()` 按文案与镜头类型自动路由，也支持随时指定 `palette`。聚光暗室镜头优先使用高反差 **亮瓷主角卡（`heroSurface`）+ 焦糖琥珀高亮（`#E86F2C`，单屏 ≤ 10%）**。
4. **禁用硬编码魔数帧阈值与像素死坐标**；使用 `fourBeat()`、`canonicalFrame()`、`useMotionStage().unit`。
5. **禁用同组多元素同帧启动**；按阅读权重错峰（`glyph: 2f` / `word: 3f` / `line: 4f` / `card: 5f`）。
6. **禁用数据滚动跳宽**；所有 KPI 数字强制 `fontVariantNumeric: 'tabular-nums'`。
7. **禁用 `Math.random()` 与 `Date.now()`**；伪随机统一使用 `mulberry32(seed)` 或 `hash01(n)`。
8. **禁用 `backdrop-filter: blur()` 与 CSS `@keyframes`**；景深改用多层渐变、双层柔影、`GrainOverlay` 与瞬时速度驱动的 SVG `SpeedBlur`。
9. **禁用落定后主体文字继续挂 `Math.sin` 晃动**；呼吸感只存在于 `MotionStage` 底场。
10. **禁用跳过 5 关键帧抽检与独立评委 7 维盲审**：每个新镜头必须跑完 `npm run qa:frames` 并由**独立评委 Subagent**（加载 [`prompts/critic_subagent.md`](./prompts/critic_subagent.md)）按 [`evals/qa_rubric.md`](./evals/qa_rubric.md) 7 个维度（0–10 分，满分 70）独立打分：**总分 ≥ 60/70 且 7 个单项均 ≥ 7.5** 方可准入；不达标自动打回返工（最多 2 轮）。

## 四种调用模式

1. **按脚本场景自动路由成片**：查下方路由表与 `registry.json`，优先复用 `status: "shipped"` 的镜头真实源码（严禁凭记忆手搓简化版）；若需要未入库词条，先走模式 3 生成并验收。
2. **单镜头 / 透明叠层贴片**：支持 `supportsTransparent: true` 的镜头（如 `M011`、`M013`）传入 `transparent: true` 即可剥离底场直接叠加在口播/录屏上方。
3. **NEON 微批次扩库（每批严格 5 镜）**：读取 `prompts/neon_batch_system.md`，通过 `npm run new:shot -- --id Mxxx` 生成骨架，依次走“镜头灵魂 → 图层拆分 → 四拍物理节奏 → 编码实现 → 5 帧 QA 验收”把 Batch 2–20 逐步补满。
4. **旧镜头升维重构**：参考 `legacy_v0/` 归档源码与 `prompts/refactor_v0_to_v1.md`，用新原语体系重写并完成双画幅适配。

## 场景 → 镜头自动路由表（对齐 `registry.json`）

- **产品发布开场**：`M047` 局部聚光探照 *(已入库 · 精密光学暗室)* → `M094` 章节大字定版 → `M083` 窗口入场浮升 *(已入库)* → `M037` 屏幕空间斜切
- **金句观点开场**：`M011` 逐行遮罩升起 *(已入库 · 黄金样板 #1)* / `M013` 字符瀑布错落 *(已入库)*
- **电影张力钩子**：`M001` 希区柯克变焦 *(已入库)* / `M009` 速度坡道急停 *(已入库)*
- **高燃节奏转场**：`M002` 急速甩镜转场 *(已入库)* / `M051` 强拍冲击震屏 / `M054` 预备蓄力回弹
- **核心卖点演示**：`M081` 光标自动演示 → `M082` 焦点放大镜跟拍 → `M017` 笔触高光扫词
- **数据战绩展示**：`M061` 滚动计数器 → `M063` 曲线描边追踪 → `M070` 指标对比天平
- **收尾品牌落款**：`M097` 光门 LOGO 收尾 / `M100` 签名笔迹落款

## 底层原语开箱速查

```tsx
import {
  MotionStage,
  useMotionStage,
  BaselineMaskText,
  MaskReveal,
  CameraRig,
  SpeedBlur,
  GrainOverlay,
  Vignette,
  SheenSweep,
  AudioCueTrack,
  fourBeat,
  evalToken,
  remapSpeedRamp,
  staggerProgress,
  velocityAt,
  computeDollyZoom,
  softShadow,
  alpha,
} from '../../../primitives';
import {FONT_STACKS, TIMING, PALETTES} from '../../../tokens';
```

## 常用开箱命令

```bash
npm run gen:sfx                  # 生成全套零版权立体声 WAV 拟音到 public/audio/
npm run new:shot -- --id M014    # 按 registry.json 自动生成新镜头骨架
npm run validate                 # Schema 契约 + Anti-Slop + 禁调试文案/禁900字重门禁
npm run typecheck                # TypeScript 严格类型检查
npm test                         # Vitest 物理内核与 100 词完整性单测
npm run qa:jitter                # 定格阶段连续 10 帧逐像素零抖动门禁 (16:9 + 9:16)
npm run qa:frames                # 渲染全部 shipped 镜头 5 关键帧抽检 (16:9 + 9:16)
npm run qa:frames -- --only M011 # 仅抽检指定镜头
npm run render:previews          # 渲染轻量 MP4 预览与封面 PNG 至 workbench/media/
npm run studio                   # 启动 Remotion Studio 预览全部镜头与 Showreel
npm run workbench                # 启动本地联动工作台 http://127.0.0.1:4180
```
