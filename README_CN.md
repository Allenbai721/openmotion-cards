# openmotion-cards（开源程序化动效镜头卡库与 AI Skill）

基于 **109 镜头注册体系（`M001–M100` 核心词库 + `M101–M109` 开场与品牌扩容）**、**原生 60fps 双画幅安全区**、**`BrandKit` 一键换品牌皮**、**离线 SIL OFL 可商用字体**、**17 组立体声材质拟音** 与 **7 道自动化质检门禁** 构建的新一代开源 Remotion 动效系统。

[English README](./README.md)

## v2.0 核心能力

- **纯正 60fps 超丝滑 + `16:9 / 9:16` 原生双画幅**：全库采用归一化时间轴与 `toF30()` 帧率无关换算，非转场镜头一律停在最美完整定版（Hold-to-End），方便剪辑直接切镜。
- **规则化 2/3/4/5 色系统 + `BrandKit` 换肤中枢**：内置 **15 套抗压缩色盘**（含 `alpenglow-dawn`、`midnight-sapphire`、`cinema-teal-amber`、`starbucks-reserve` 等）与 `recommendPalette()` 自动选色路由，严禁死纯黑底，高亮面积克制可控；通过 `BrandKitProvider` 可一键替换品牌名、标志插槽、色盘与落款。
- **本地可商用字体库 + 极端文案防爆框**：离线预加载 4 套 SIL OFL 商用可变字体族（`OM Display Sans`、`OM Sans SC`、`OM Serif` 正体/斜体、`OM Mono`），配合 `fitDisplayFontSize()` 自动适配超短词、长句与中英混排。
- **17 组零版权立体声材质拟音（`-1.0 dBTP` 无削波）**：按物理材质匹配音效（破晓晨风、钨丝起弧、电流涌升、飞牌硬锁、棉纸压印、液压升降臂、空间流线地景、磁吸瓷砖锁合、低频定音冲击等）。
- **7 道严苛质量门禁**：`typecheck` → `test` → `validate`（Anti-Slop + Schema + 禁调试文案/禁假粗体 `900`）→ `qa:jitter`（定格期连续 10 帧 **0 像素抖动**）→ `qa:frames --critic`（8 帧高密度双画幅抽检）→ 独立评委 7 维 0–10 盲审标准（总分 ≥ 60/70 且各项 ≥ 7.5）→ 原生 `1080p @ 60fps` 高码率预览。

## 快速上手

```bash
npm install
npm run gen:sfx          # 生成 17 组零版权立体声 WAV 材质拟音到 public/audio/
npm run typecheck        # TypeScript 严格检查
npm test                 # 运行物理曲线、BrandKit、防爆框与注册表完整性单测
npm run validate         # Schema + Anti-Slop + Anti-Jitter 静态门禁
npm run qa:jitter        # 校验定格阶段连续 10 帧 0 像素抖动（16:9 & 9:16）
npm run qa:frames        # 渲染双画幅关键帧联系表（加 --critic 启用 8 帧高密度）
npm run render:previews  # 生成原生 1080p@60fps 预览视频与封面图
npm run studio           # 打开 Remotion Studio 实时调试
npm run workbench        # 启动本地工作台 http://127.0.0.1:4180
```

## 已入库 16 张 S 级镜头卡

### 核心旗舰样板（`M001–M100`）

| 编号 | 镜头名称 | 分类 | 默认色盘 | 画幅 |
|---|---|---|---|---|
| `M001` | 希区柯克变焦 | `camera` | `obsidian-studio` | 16:9 & 9:16 |
| `M002` | 急速甩镜转场 | `camera` | `editorial-sage` → `obsidian-studio` | 16:9 & 9:16 |
| `M009` | 速度坡道急停 | `camera` | `obsidian-studio` | 16:9 & 9:16 |
| `M011` | 逐行遮罩升起 *(黄金样板 #1)* | `typography` | `editorial-sage` | 16:9 & 9:16 + α |
| `M013` | 字符瀑布错落 | `typography` | `editorial-sage` | 16:9 & 9:16 + α |
| `M047` | 局部聚光探照 | `lighting` | `amber-darkroom` | 16:9 & 9:16 |
| `M083` | 窗口入场浮升 *(黄金样板 #2)* | `product-demo` | `porcelain-saas` | 16:9 & 9:16 |

### 开场与品牌扩容（`M101–M109`）

| 编号 | 镜头名称 | 批次 | 默认色盘 | 亮点 |
|---|---|---|---|---|
| `M101` | 大字距字标结晶 | B21 | `alpenglow-dawn` | 破晓日照金山天际线 + 字距收敛定版 |
| `M102` | 魔术星芒飞牌定格 | B21 | `midnight-sapphire` | 午夜蓝宝石聚光翻牌与星芒定格 |
| `M103` | 环形卡阵标题开场 | B21 | `amber-darkroom` | 亚像素平滑公转微卡阵 + 双级标题 |
| `M104` | 俯拍三板巡视骤降 | B22 | `obsidian-studio` | 62° 桌面三板巡视骤降拍平 2D |
| `M105` | 笔画分段悬念构字 | B22 | `amber-darkroom` | 支持任意英文词的熔金钨丝悬念构字 |
| `M106` | 暖纸活版品牌开场 | B22 | `terracotta-press` | 暖棉纸活版逐字压印与等宽副标 |
| `M107` | 升降臂拉升揭示 | B23 | `porcelain-saas` | 3D 摇臂俯仰由微距单行拉升揭示全局 |
| `M108` | 暗场流线地景开场 | B23 | `cinema-teal-amber` | 真针孔透视无缝丝带流线地景 |
| `M109` | 三维碎裂重聚定版 | B23 | `midnight-sapphire` | 5×5 曼哈顿波纹磁吸重聚无缝 2D 巨石 |

## 目录说明

- `SKILL.md` / `QUALITY_PLAYBOOK.md`：AI Agent 主规范、零抖动红线与 7 条导演级质感铁律
- `tokens/`：物理、节奏、15 套色盘与 `BrandKit` 单源配置
- `primitives/`：可复用动效原语、字体预加载、防崩版与换肤组件
- `shots/`：按分类组织的成品镜头卡源码
- `public/fonts/` & `public/audio/`：离线 SIL OFL 商用字体与 17 组立体声 WAV 拟音
- `evals/qa_rubric.md` & `prompts/critic_subagent.md`：独立评委 7 维 0–10 打分门禁
- `workbench/`：本地实时联动工作台（预览画廊 + 曲线台 + 词库面板）

## 开源协议

MIT（内置字体遵循 SIL OFL 开源商用协议，生成音效为 CC0 无版权限制）。
