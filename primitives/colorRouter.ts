import {
  COLOR_RULES,
  PALETTES,
  PALETTE_NAMES,
  type ColorTierCount,
  type PaletteName,
  type PaletteTokens,
} from '../tokens';

export interface ColorRouteInput {
  categoryDir?: string;
  copyText?: string;
  preferredTier?: ColorTierCount;
  preferDark?: boolean;
  explicitPalette?: PaletteName;
}

export interface ColorRouteResult {
  paletteName: PaletteName;
  palette: PaletteTokens;
  tierCount: ColorTierCount;
  ratioRule: string;
  reason: string;
}

const DATA_FIVE_RE = /看板|多维|复盘|趋势|季度|留存|同比|分布|图表|战报|监控|大屏/;
const COMPARE_FOUR_RE = /对比|之前|之后|\bvs\b|前后|双轨|切换|差异|\bpk\b|a\/b/i;
const SPOTLIGHT_THREE_RE = /聚光|探照|唤醒|发布会|核心|旗舰|开场|封面|实测|干货/;
const QUOTE_TWO_RE = /金句|宣言|定版|品牌|落款|极简|黑白|海报/;

/** List all palettes belonging to a given color tier (2 / 3 / 4 / 5 colors). */
export function listPalettesByTier(tier: ColorTierCount): PaletteTokens[] {
  return PALETTE_NAMES.map((name) => PALETTES[name]).filter((p) => p.tierCount === tier);
}

/**
 * Rule-based color router selecting optimal 2/3/4/5-color palette by shot category,
 * copy semantics, and dark/light preference.
 */
export function recommendPalette(input: ColorRouteInput = {}): ColorRouteResult {
  const {categoryDir, copyText = '', preferredTier, preferDark, explicitPalette} = input;

  if (explicitPalette && PALETTES[explicitPalette]) {
    const p = PALETTES[explicitPalette];
    return {
      paletteName: explicitPalette,
      palette: p,
      tierCount: p.tierCount,
      ratioRule: p.ratioRule,
      reason: `按用户显式指定使用「${p.label}」（${p.tierCount}色体系）`,
    };
  }

  let tier: ColorTierCount | undefined = preferredTier;
  let tierReason = '';

  if (!tier) {
    if (categoryDir === 'dataviz' || DATA_FIVE_RE.test(copyText)) {
      tier = 5;
      tierReason = '涉及多维数据/趋势复盘，启用五色防撞看板色阶';
    } else if (COMPARE_FOUR_RE.test(copyText)) {
      tier = 4;
      tierReason = '包含对比/双轨语义，启用四色双强调色盘';
    } else if (
      (categoryDir === 'typography' || categoryDir === 'openers') &&
      !SPOTLIGHT_THREE_RE.test(copyText)
    ) {
      tier = 2;
      tierReason = '短金句/品牌定版题材，启用双色极简高反差';
    } else if (QUOTE_TWO_RE.test(copyText) && copyText.length <= 28) {
      tier = 2;
      tierReason = '精简金句/海报文案，启用双色极简冲击';
    } else {
      const catDefault = categoryDir
        ? (COLOR_RULES.categoryDefaults as Record<string, {tierCount: number; palette: string}>)[
            categoryDir
          ]
        : undefined;
      tier = (catDefault?.tierCount as ColorTierCount | undefined) ?? 3;
      tierReason =
        tier === 3
          ? '单主角/核心叙事镜头，启用三色 60/30/10 黄金比例'
          : `按镜头分类默认匹配 ${tier} 色体系`;
    }
  } else {
    tierReason = `按指定色数匹配 ${tier} 色体系`;
  }

  // Pick concrete palette within the resolved tier
  let chosen: PaletteName;
  const catDefault = categoryDir
    ? (COLOR_RULES.categoryDefaults as Record<string, {tierCount: number; palette: string}>)[
        categoryDir
      ]
    : undefined;

  if (tier === 2) {
    if (/克莱因|冲击|炸裂|钩子/.test(copyText)) chosen = 'cobalt-poster';
    else if (preferDark === true) chosen = 'mono-carbon';
    else if (preferDark === false) chosen = 'swiss-paper';
    else if (catDefault?.tierCount === 2 && PALETTES[catDefault.palette as PaletteName]) {
      chosen = catDefault.palette as PaletteName;
    } else chosen = 'mono-carbon';
  } else if (tier === 3) {
    if (/日照|破晓|金山|雪峰|dawn|alpine|alpenglow/i.test(copyText)) {
      chosen = 'alpenglow-dawn';
    } else if (/蓝宝石|星芒|午夜|sapphire|midnight|conjure/i.test(copyText)) {
      chosen = 'midnight-sapphire';
    } else if (/聚光|探照|唤醒|旗舰|发布会/.test(copyText) || categoryDir === 'lighting') {
      chosen = preferDark === false ? 'terracotta-press' : 'amber-darkroom';
    } else if (/封面|实测|赤陶|干货/.test(copyText)) {
      chosen = 'terracotta-press';
    } else if (/知识|松绿|杂志|沉稳/.test(copyText)) {
      chosen = 'editorial-sage';
    } else if (preferDark === true) {
      chosen = 'amber-darkroom';
    } else if (preferDark === false) {
      chosen = 'editorial-sage';
    } else if (catDefault?.tierCount === 3 && PALETTES[catDefault.palette as PaletteName]) {
      chosen = catDefault.palette as PaletteName;
    } else chosen = 'amber-darkroom';
  } else if (tier === 4) {
    if (/星巴克|咖啡|臻选|烘焙|starbucks|coffee|reserve|roastery|brew/i.test(copyText)) {
      chosen = 'starbucks-reserve';
    } else if (/青橙|电影|冲突|冷暖|反转/.test(copyText)) {
      chosen = 'cinema-teal-amber';
    } else if (/对比|pk|a\/b|电光/i.test(copyText) || preferDark === true) {
      chosen = 'electric-contrast';
    } else if (preferDark === false || /saas|软件|窗口|工具|工作流/i.test(copyText)) {
      chosen = 'porcelain-saas';
    } else if (catDefault?.tierCount === 4 && PALETTES[catDefault.palette as PaletteName]) {
      chosen = catDefault.palette as PaletteName;
    } else chosen = 'electric-contrast';
  } else {
    if (preferDark === true || /监控|大屏|暗室|战报/.test(copyText)) {
      chosen = 'studio-analytics-dark';
    } else {
      chosen = 'studio-analytics-light';
    }
  }

  const palette = PALETTES[chosen];
  return {
    paletteName: chosen,
    palette,
    tierCount: palette.tierCount,
    ratioRule: palette.ratioRule,
    reason: `${tierReason} → 推荐「${palette.label}」`,
  };
}
