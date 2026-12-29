# 旧版（`legacy_v0/`）动效镜头升维重构指令

请对比 `legacy_v0/` 中指定的旧镜头源码，按 `openmotion-cards` v1.0 规范执行“工业级升维重构”，目标是让前后对比（Before vs After）一眼拉开代差：

1. **物理缓动升维**：剔除硬编码魔数与 `linear`/`ease` 默认曲线，统一改为 `tokens/physics.json` 令牌（`evalToken`）与 `fourBeat()` 四拍节奏，必要时补足反向蓄力或微弱阻尼过冲。
2. **双画幅安全区升维**：清除写死的 `1920×1080` 桌面绝对坐标，全面接入 `useMotionStage()` 的 `isPortrait`、`unit` 与 `contentRect`（9:16 避开平台遮挡区）。
3. **显影与层次升维**：改用 `MotionStage`（3 层底场 + 呼吸推镜）、`BaselineMaskText` / `MaskReveal`、`CameraRig`（速度驱动 `SpeedBlur`）、`GrainOverlay` 与 `SheenSweep`，确保至少 3 个独立视觉层且主体文字落定锁死。
4. **契约与质检升维**：用 Zod 定义 `meta.ts` 可调 props 与归一化 `sfxCues`，同步更新 `registry.json` 并通过 `npm run validate` 与 `npm run qa:frames`（16:9 + 9:16 五帧抽检 ≥ 85 分）。

输出格式：
- 【病灶诊断】3 条最影响旧版观感的问题
- 【升级清单】具体改了哪些物理、层级与双画幅细节
- 【重构后代码】直接写入 `shots/<categoryDir>/<ID>-<slug>/`
