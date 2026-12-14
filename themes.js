/* АРМАДА — пресеты тем кабинета (шаг 2). Без ?theme= на проде — переменные из styles.css. */
/* было 'use strict' в обёртке — снято (фаза 7.4), this в коде нет */

/** Параметры как в docs/design/theme-studio (16 пресетов). */

var thARMADA_THEME_IDS = Object.keys(thARMADA_THEMES);
var STAGING_THEME_IDS = thARMADA_THEME_IDS;
var fontsLoaded = Object.create(null);

var DENSITY_VARS = {
  compact: { '--pad': '8px', '--gap': '6px', '--touch': '40px', '--fs': '14px' },
  normal: { '--pad': '12px', '--gap': '8px', '--touch': '44px', '--fs': '15px' },
  roomy: { '--pad': '16px', '--gap': '12px', '--touch': '48px', '--fs': '16px' },
};

var ENTRY_THEME_CACHE_KEY = 'armada_entry_theme_cache_v1';

var THEME_FONT_OPTIONS = [
  'Onest',
  'Manrope',
  'IBM Plex Sans',
  'Golos Text',
  'PT Sans',
  'PT Serif',
  'Montserrat',
  'Rubik',
  'Nunito',
  'IBM Plex Mono',
];

/** БАГИ №167: каталог перевозчика для брендинга входа /z/<код>/ — один запрос на область за загрузку страницы.
 * Раньше .then(armadaSyncEntryBranding) заново слал запрос, пока у пространства нет logo (или при 429/503) —
 * бесконечный цикл, лимит чтения IP выбирался за секунды. Неудача — один повтор не раньше чем через 30 с. */
var armadaPortalCatalogAsked = {};
var ARMADA_PORTAL_CATALOG_RETRY_MS = 30000;

globalThis.ARMADA_THEMES = thARMADA_THEMES;
globalThis.ARMADA_THEME_IDS = thARMADA_THEME_IDS;
globalThis.ARMADA_THEME_STAGING_IDS = STAGING_THEME_IDS;
globalThis.armadaLum = thLum;
globalThis.armadaContrast = contrast;
globalThis.armadaOnColor = onColor;
globalThis.armadaThemeVars = armadaThemeVars;
globalThis.armadaThemeEffectiveRadius = armadaThemeEffectiveRadius;
globalThis.armadaThemePresetForUi = armadaThemePresetForUi;
globalThis.applyArmadaTheme = applyArmadaTheme;
globalThis.armadaThemeStagingHost = armadaThemeStagingHost;
globalThis.armadaThemePresetFromId = armadaThemePresetFromId;
globalThis.armadaParseThemeQuery = armadaParseThemeQuery;
globalThis.armadaApplyThemeFromUrl = armadaApplyThemeFromUrl;
globalThis.defaultSpaceThemeConfig = defaultSpaceThemeConfig;
globalThis.normalizeSpaceThemeConfig = normalizeSpaceThemeConfig;
globalThis.armadaThemeLogoBytes = armadaThemeLogoBytes;
globalThis.armadaResolvedThemeTokens = armadaResolvedThemeTokens;
globalThis.armadaResetThemeInline = armadaResetThemeInline;
globalThis.armadaApplyDefaultAppTheme = armadaApplyDefaultAppTheme;
globalThis.armadaApplyDensity = armadaApplyDensity;
globalThis.armadaSyncEntryBranding = armadaSyncEntryBranding;
globalThis.armadaApplySpaceThemeForSpace = armadaApplySpaceThemeForSpace;
globalThis.armadaContrastLabel = armadaContrastLabel;
globalThis.armadaButtonContrastLabel = armadaButtonContrastLabel;
globalThis.armadaSuggestReadableAccent = armadaSuggestReadableAccent;
globalThis.armadaColorsFromLogo = armadaColorsFromLogo;
globalThis.armadaCompressImageFile = armadaCompressImageFile;
globalThis.ARMADA_THEME_FONT_OPTIONS = THEME_FONT_OPTIONS;
globalThis.armadaEntryContextKind = armadaEntryContextKind;
globalThis.armadaResolvePortalCarrierSpace = armadaResolvePortalCarrierSpace;
globalThis.armadaShouldApplySpaceTheme = armadaShouldApplySpaceTheme;

armadaApplyThemeFromUrl();
