export type LayoutTheme = 'neon' | 'atlas' | 'glass';
export const layoutThemeIds: readonly LayoutTheme[] = ['neon', 'atlas', 'glass'] as const;
export const defaultLayoutTheme: LayoutTheme = 'neon';
export const isLayoutTheme = (value: unknown): value is LayoutTheme =>
  value === 'neon' || value === 'atlas' || value === 'glass';

// Mirrors the panel's layout themes plus an optional Android frosted Glass theme:
// - neon: dark operational view with scheme-tinted charcoal surfaces
// - atlas: light warm-paper editorial view with high-contrast accents
// - glass: optional smoked-slate frosted glass with readable opaque hex fallbacks
export type LayoutPalette = {
  page: string; panel: string; panelAlt: string; raised: string; ink: string; muted: string;
  line: string; accent: string; accentSoft: string; nav: string; field: string; danger: string;
  success: string; dangerSoft: string; hero: string; heroInk: string; heroMuted: string;
  navActive: string; navActiveInk: string; map: string; mapLine: string; mapNode: string;
  mapNodeLine: string; mapInk: string; mapMuted: string; surfaceRadius: number; controlRadius: number;
};

export type GlassSurfaceTokens = {
  card: string;
  cardAlt: string;
  cardActive: string;
  nav: string;
  sheet: string;
  border: string;
  highlight: string;
  opaqueCard: string;
  opaqueCardAlt: string;
  opaqueBorder: string;
};

export const layoutTokens: Record<LayoutTheme, LayoutPalette> = {
  neon: { page: '#07100f', panel: '#0d1c1a', panelAlt: '#10221f', raised: '#142a26', ink: '#e8f7f2', muted: '#95ada7', line: '#1d3935', accent: '#23ddc6', accentSoft: '#10332f', nav: '#071310', field: '#091715', danger: '#ff9b9b', success: '#65e0bb', dangerSoft: '#29191e', hero: '#0b2925', heroInk: '#eef7f4', heroMuted: '#a6c4bb', navActive: '#10332f', navActiveInk: '#88f1dd', map: '#091715', mapLine: '#34524a', mapNode: '#142a26', mapNodeLine: '#2c594f', mapInk: '#e8f7f2', mapMuted: '#95ada7', surfaceRadius: 18, controlRadius: 16 },
  // The panel's Atlas layout is warm paper chrome; its world/mesh canvases stay dark for contrast.
  atlas: { page: '#eeeee7', panel: '#f5f4ed', panelAlt: '#f0efe8', raised: '#e5e4db', ink: '#1a1f1c', muted: '#565b53', line: '#cbc9be', accent: '#42634e', accentSoft: '#e5e4db', nav: '#e7e6dd', field: '#faf9f3', danger: '#914b40', success: '#41634d', dangerSoft: '#f2e8e4', hero: '#1a211e', heroInk: '#f3f0e5', heroMuted: '#b3bfb0', navActive: '#1a1f1c', navActiveInk: '#f3f0e5', map: '#1b2420', mapLine: '#38443b', mapNode: '#26332b', mapNodeLine: '#526452', mapInk: '#f3f0e5', mapMuted: '#b7c1b2', surfaceRadius: 18, controlRadius: 16 },
  // Optional Glass theme: all base LayoutPalette fields are readable opaque hex fallbacks.
  glass: { page: '#090e14', panel: '#141d27', panelAlt: '#19232f', raised: '#212e3d', ink: '#f2f6fa', muted: '#a6b3c2', line: '#2b3a4a', accent: '#35d9c5', accentSoft: '#153138', nav: '#0c121a', field: '#101821', danger: '#ff9b9b', success: '#5ee0b5', dangerSoft: '#2d1a21', hero: '#121d27', heroInk: '#f2f6fa', heroMuted: '#a9b7c6', navActive: '#18323a', navActiveInk: '#9cf2e4', map: '#0a1118', mapLine: '#314456', mapNode: '#1c2836', mapNodeLine: '#3b546b', mapInk: '#f2f6fa', mapMuted: '#a6b3c2', surfaceRadius: 18, controlRadius: 16 },
};

// Palette source: AvaMeshSystem delta.22, web/src/panel/palette-registry.ts.
export const colorSchemes = [
  {id:'teal',name:'فیروزه‌ای',nameEn:'Teal',primary:'#0fae9e',secondary:'#23ddc6',soft:'#10332f',border:'#1f675d',highlight:'#88f1dd',glow:'#00d7bc24',glowSoft:'#00d7bc10',page:'#07100f',pageMid:'#0a1917',sidebar:'#071310',panel:'#0d1c1a',panelAlt:'#10221f',panelRaised:'#142a26',field:'#091715',note:'#102a25',line:'#193b37',grid:'#68c9b31d'},
  {id:'blue',name:'آبی',nameEn:'Blue',primary:'#4d91ff',secondary:'#73b6ff',soft:'#142d4d',border:'#315b8e',highlight:'#a8d1ff',glow:'#4d91ff24',glowSoft:'#4d91ff10',page:'#080e18',pageMid:'#0d1728',sidebar:'#070e19',panel:'#0e1927',panelAlt:'#122033',panelRaised:'#172944',field:'#0a1422',note:'#14263c',line:'#263951',grid:'#76a9f01d'},
  {id:'mint',name:'سبز نعنایی',nameEn:'Mint',primary:'#30b779',secondary:'#72dfa8',soft:'#143528',border:'#2f704f',highlight:'#a3e7bf',glow:'#30b77924',glowSoft:'#30b77910',page:'#08120d',pageMid:'#0b1a12',sidebar:'#08140e',panel:'#0e1d14',panelAlt:'#12251a',panelRaised:'#193323',field:'#0a1710',note:'#132a1c',line:'#214132',grid:'#74d69a1d'},
  {id:'amber',name:'کهربایی',nameEn:'Amber',primary:'#d79825',secondary:'#f2bd55',soft:'#38290f',border:'#806021',highlight:'#f7d58b',glow:'#d7982524',glowSoft:'#d7982510',page:'#151108',pageMid:'#20170a',sidebar:'#171207',panel:'#21190b',panelAlt:'#29200e',panelRaised:'#38290f',field:'#191407',note:'#34230c',line:'#493815',grid:'#e2b7521d'},
  {id:'coral',name:'مرجانی',nameEn:'Coral',primary:'#d56450',secondary:'#f58d78',soft:'#3b211e',border:'#7b453c',highlight:'#ffb2a3',glow:'#d5645024',glowSoft:'#d5645010',page:'#160d0c',pageMid:'#21110f',sidebar:'#170c0b',panel:'#211412',panelAlt:'#2b1916',panelRaised:'#39211d',field:'#190f0d',note:'#35201b',line:'#4b2b28',grid:'#e88b741d'},
  {id:'rose',name:'رز',nameEn:'Rose',primary:'#ef668f',secondary:'#ff9bb7',soft:'#3b1d2d',border:'#85445f',highlight:'#ffb0cb',glow:'#ef668f24',glowSoft:'#ef668f10',page:'#160a11',pageMid:'#200d17',sidebar:'#150913',panel:'#20111a',panelAlt:'#2a1522',panelRaised:'#3b1d2d',field:'#180c14',note:'#351a28',line:'#4b2637',grid:'#ed83aa1d'},
  {id:'violet',name:'بنفش',nameEn:'Violet',primary:'#9675f4',secondary:'#b8a3ff',soft:'#271d43',border:'#5d4b93',highlight:'#d2c3ff',glow:'#9675f424',glowSoft:'#9675f410',page:'#100c1a',pageMid:'#19102a',sidebar:'#100b1b',panel:'#191326',panelAlt:'#211a32',panelRaised:'#271d43',field:'#110d1c',note:'#281c3e',line:'#392c58',grid:'#aa94f21d'},
  {id:'ice',name:'یخی',nameEn:'Ice',primary:'#36a8ca',secondary:'#65d0e5',soft:'#12303b',border:'#26586b',highlight:'#8edfeb',glow:'#36a8ca24',glowSoft:'#36a8ca10',page:'#081219',pageMid:'#0c1b25',sidebar:'#07141b',panel:'#0e1c25',panelAlt:'#122632',panelRaised:'#12303b',field:'#09151c',note:'#142a34',line:'#20404b',grid:'#6dc9dd1d'},
] as const;
export type ColorScheme = typeof colorSchemes[number]['id'];
export const defaultColorScheme: ColorScheme = 'teal';
export const isColorScheme = (value: unknown): value is ColorScheme =>
  colorSchemes.some(preset => preset.id === value);

export function resolveStoredTheme(
  savedJson: string | null | undefined,
  legacyLayout?: string | null,
): { layoutTheme: LayoutTheme; colorScheme: ColorScheme } {
  let layoutTheme: LayoutTheme = legacyLayout === 'atlas' ? 'atlas' : defaultLayoutTheme;
  let colorScheme: ColorScheme = defaultColorScheme;
  if (savedJson) {
    try {
      const data = JSON.parse(savedJson) as { layoutTheme?: unknown; colorScheme?: unknown } | null;
      if (isLayoutTheme(data?.layoutTheme)) layoutTheme = data.layoutTheme;
      if (isColorScheme(data?.colorScheme)) colorScheme = data.colorScheme;
    } catch {
      // Retain default or legacy layout if stored appearance JSON is corrupt.
    }
  }
  return { layoutTheme, colorScheme };
}

const channels = (color: string) => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));

function mix(base: string, tint: string, amount: number): string {
  const b = channels(base), t = channels(tint);
  return '#' + b.map((ch, i) => Math.round(ch + (t[i] - ch) * amount).toString(16).padStart(2, '0')).join('');
}

function luminance(color: string): number {
  const [r, g, b] = channels(color).map(channel => {
    const n = channel / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

function atlasAction(primary: string, against: string): string {
  // Retain the web preset's hue, darkened just enough for legible small labels
  // and crisp white text on filled accents against the Atlas warm-paper chrome.
  for (let darkness = 0; darkness <= 0.82; darkness += 0.03) {
    const candidate = mix(primary, '#000000', darkness);
    if (contrast(candidate, against) >= 4.6 && contrast(candidate, '#ffffff') >= 4.6) return candidate;
  }
  return mix(primary, '#000000', 0.82);
}

function darkActionInk(accent: string, fallbackDark: string): string {
  return contrast(fallbackDark, accent) >= 4.5 ? fallbackDark : '#080c10';
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = channels(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

export type HomeVisualPalette = {
  dashboardBg: string;
  dashboardShade: string;
  cardSurface: string;
  serverSurface: string;
  cardBorder: string;
  metaSurface: string;
  badgeSurface: string;
  gridStroke: string;
  trackOff: string;
  trackOn: string;
  connectedColor: string;
  connectingColor: string;
  failedColor: string;
  uploadColor: string;
  downPoint: string;
  upPoint: string;
  sharedPoint: string;
  mapLandDot: string;
  mapLandDotDim: string;
  mapMarker: string;
  mapShade: string;
  orbHaloInnerConnected: string;
  orbHaloInnerDisconnected: string;
  orbHaloOuterConnected: string;
  orbHaloOuterDisconnected: string;
  orbBodyConnected: readonly [string, string, string, string, string];
  orbBodyDisconnected: readonly [string, string, string, string, string];
  orbBounceConnected: string;
  orbBounceDisconnected: string;
  orbRimStart: string;
  orbRimMid: string;
  orbRimEndConnected: string;
  orbRimEndDisconnected: string;
  orbGridConnected: string;
  orbGridDisconnected: string;
  orbLandConnected: string;
  orbLandDisconnected: string;
  orbLimb: string;
  orbShadow: string;
  orbPowerStartConnected: string;
  orbPowerStartDisconnected: string;
  orbPowerEnd: string;
  orbPowerIcon: string;
  orbSatellitePanel: string;
  orbSatelliteBody: string;
  orbSatelliteTints: readonly [string, string, string];
  orbPinFill: string;
  orbPinCore: string;
};

export type ActiveLayoutPalette = LayoutPalette & {
  layoutTheme: LayoutTheme;
  colorScheme: ColorScheme;
  actionInk: string;
  mapAccent: string;
  isNeon: boolean;
  isDark: boolean;
  isGlass: boolean;
  glass?: GlassSurfaceTokens;
  homeVisual: HomeVisualPalette;
};

export function isDarkPalette(palette: Pick<ActiveLayoutPalette, 'isNeon'> & { isDark?: boolean }): boolean {
  return palette.isDark ?? palette.isNeon;
}

export function resolveCardSurface(
  palette: ActiveLayoutPalette,
  options?: { translucent?: boolean; active?: boolean; alt?: boolean },
): { backgroundColor: string; borderColor: string; topHighlight?: string } {
  const translucent = options?.translucent !== false;
  if (palette.isGlass && palette.glass && translucent) {
    return {
      backgroundColor: options?.active
        ? palette.glass.cardActive
        : options?.alt
          ? palette.glass.cardAlt
          : palette.glass.card,
      borderColor: options?.active ? palette.accent : palette.glass.border,
      topHighlight: palette.glass.highlight,
    };
  }
  return {
    backgroundColor: options?.active
      ? palette.accentSoft
      : options?.alt
        ? palette.panelAlt
        : palette.panel,
    borderColor: options?.active ? palette.accent : palette.line,
  };
}

const activePalettes = new Map<string, ActiveLayoutPalette>();

export function getLayoutTokens(layout: LayoutTheme, colorScheme: ColorScheme = defaultColorScheme): ActiveLayoutPalette {
  const safeLayout: LayoutTheme = isLayoutTheme(layout) ? layout : defaultLayoutTheme;
  const safeScheme: ColorScheme = isColorScheme(colorScheme) ? colorScheme : defaultColorScheme;
  const key = `${safeLayout}/${safeScheme}`;
  const cached = activePalettes.get(key);
  if (cached) return cached;
  const preset = colorSchemes.find(color => color.id === safeScheme) ?? colorSchemes[0];
  const base = layoutTokens[safeLayout];
  const reference = safeScheme === 'teal';

  // --- Atlas (Light warm-paper) ---
  if (safeLayout === 'atlas') {
    const atlasSoft = mix(base.panel, preset.primary, 0.11);
    const atlasAccent = atlasAction(preset.primary, atlasSoft);
    const atlasPanelAlt = mix('#f0efe8', preset.primary, 0.025);
    const atlasRaised = mix('#e6e5dc', preset.primary, 0.04);
    const atlasLine = mix('#cbc9be', preset.primary, 0.08);
    const atlasHero = mix('#1a211e', preset.primary, 0.08);
    const atlasOrbTint1 = mix('#dde6df', preset.primary, 0.08);
    const atlasOrbTint2 = mix('#c6d5cb', preset.primary, 0.10);
    const atlasOrbTint3 = mix('#b3c4b8', preset.primary, 0.10);
    const atlasOrbTint4 = mix('#9ab0a2', preset.primary, 0.10);
    const homeVisual: HomeVisualPalette = {
      dashboardBg: base.page,
      dashboardShade: atlasSoft,
      cardSurface: base.panel,
      serverSurface: base.panel,
      cardBorder: atlasLine,
      metaSurface: 'rgba(245,244,237,0.94)',
      badgeSurface: atlasPanelAlt,
      gridStroke: base.muted,
      trackOff: atlasLine,
      trackOn: atlasSoft,
      connectedColor: base.success,
      connectingColor: atlasAccent,
      failedColor: base.danger,
      uploadColor: '#8f5b22',
      downPoint: base.success,
      upPoint: '#8f5b22',
      sharedPoint: base.ink,
      mapLandDot: atlasAccent,
      mapLandDotDim: base.muted,
      mapMarker: atlasAccent,
      mapShade: base.page,
      orbHaloInnerConnected: atlasAccent,
      orbHaloInnerDisconnected: atlasAccent,
      orbHaloOuterConnected: base.muted,
      orbHaloOuterDisconnected: base.muted,
      orbBodyConnected: ['#fbfcf4', atlasOrbTint1, atlasOrbTint2, atlasOrbTint3, atlasOrbTint4],
      orbBodyDisconnected: ['#fbfcf4', '#e4e7df', '#cfd5cc', '#b6c3b9', '#9dafa3'],
      orbBounceConnected: atlasAccent,
      orbBounceDisconnected: atlasAccent,
      orbRimStart: '#f6f7ee',
      orbRimMid: atlasAccent,
      orbRimEndConnected: atlasAccent,
      orbRimEndDisconnected: atlasAccent,
      orbGridConnected: atlasAccent,
      orbGridDisconnected: atlasAccent,
      orbLandConnected: atlasAccent,
      orbLandDisconnected: '#263a32',
      orbLimb: '#d9e3d8',
      orbShadow: '#263a32',
      orbPowerStartConnected: atlasAccent,
      orbPowerStartDisconnected: '#3e5249',
      orbPowerEnd: '#263a32',
      orbPowerIcon: '#f2fffc',
      orbSatellitePanel: '#2b3831',
      orbSatelliteBody: '#394a40',
      orbSatelliteTints: [atlasAccent, mix('#6d8274', atlasAccent, 0.3), mix('#8ea395', atlasAccent, 0.2)],
      orbPinFill: atlasAccent,
      orbPinCore: '#fbfff8',
    };
    const tokens: ActiveLayoutPalette = {
      ...base,
      layoutTheme: 'atlas',
      colorScheme: safeScheme,
      panelAlt: atlasPanelAlt,
      raised: atlasRaised,
      line: atlasLine,
      hero: atlasHero,
      accent: atlasAccent,
      accentSoft: atlasSoft,
      navActive: atlasSoft,
      navActiveInk: base.ink,
      isNeon: false,
      isDark: false,
      isGlass: false,
      actionInk: '#ffffff',
      mapAccent: preset.secondary,
      homeVisual,
    };
    activePalettes.set(key, tokens);
    return tokens;
  }

  // --- Glass (Optional frosted translucent dark with opaque hex fallbacks) ---
  if (safeLayout === 'glass') {
    const glassPage = mix('#090e14', preset.page, 0.28);
    const glassPageMid = mix('#101924', preset.pageMid, 0.32);
    const glassPanel = mix('#141d27', preset.panel, 0.24);
    const glassPanelAlt = mix('#19232f', preset.panelAlt, 0.24);
    const glassRaised = mix('#212e3d', preset.panelRaised, 0.24);
    const glassNav = mix('#0c121a', preset.sidebar, 0.26);
    const glassField = mix('#101821', preset.field, 0.24);
    const glassSoft = mix('#162934', preset.soft, 0.42);
    const glassLine = mix('#2c3b4c', preset.border, 0.24);
    const glassAccent = reference ? '#2ce0ca' : preset.secondary;
    const glassInk = mix('#f2f6fa', preset.highlight, 0.08);
    const glassMuted = mix('#a6b3c2', preset.highlight, 0.08);
    const glassUpload = safeScheme === 'teal' || safeScheme === 'mint' ? '#93a5ff' : mix(preset.highlight, '#ffffff', 0.14);
    const glassEdge = mix('#e4effa', preset.highlight, 0.18);
    const glassTokens: GlassSurfaceTokens = {
      card: rgba(glassPanel, 0.80),
      cardAlt: rgba(glassPanelAlt, 0.84),
      cardActive: rgba(glassSoft, 0.86),
      nav: rgba(glassNav, 0.88),
      sheet: rgba(glassPanel, 0.94),
      border: rgba(glassEdge, 0.16),
      highlight: rgba('#ffffff', 0.15),
      opaqueCard: glassPanel,
      opaqueCardAlt: glassPanelAlt,
      opaqueBorder: glassLine,
    };
    const homeVisual: HomeVisualPalette = {
      dashboardBg: glassPage,
      dashboardShade: glassPageMid,
      cardSurface: glassTokens.card,
      serverSurface: glassTokens.cardAlt,
      cardBorder: glassTokens.border,
      metaSurface: rgba(glassPanelAlt, 0.82),
      badgeSurface: rgba(glassAccent, 0.15),
      gridStroke: mix('#4c6075', preset.border, 0.30),
      trackOff: glassRaised,
      trackOn: mix(glassRaised, preset.primary, 0.46),
      connectedColor: '#4ade9f',
      connectingColor: glassAccent,
      failedColor: '#ff9b9b',
      uploadColor: glassUpload,
      downPoint: '#aafbe2',
      upPoint: mix(glassUpload, '#ffffff', 0.28),
      sharedPoint: preset.highlight,
      mapLandDot: mix(preset.secondary, '#8fb3d4', 0.32),
      mapLandDotDim: mix('#41566c', preset.border, 0.28),
      mapMarker: glassAccent,
      mapShade: glassPage,
      orbHaloInnerConnected: mix(preset.highlight, '#e6f5ff', 0.32),
      orbHaloInnerDisconnected: mix('#6a859e', preset.border, 0.30),
      orbHaloOuterConnected: mix(preset.primary, '#5d84a6', 0.25),
      orbHaloOuterDisconnected: mix('#3a5064', preset.border, 0.25),
      orbBodyConnected: [mix(preset.highlight, '#ffffff', 0.45), mix(preset.primary, '#4e7c9b', 0.22), glassSoft, glassPanel, glassPage],
      orbBodyDisconnected: [mix('#7b94ac', preset.secondary, 0.28), mix('#3f5569', preset.border, 0.28), glassPanelAlt, glassPanel, glassPage],
      orbBounceConnected: mix(preset.secondary, '#d6eeff', 0.22),
      orbBounceDisconnected: mix('#566f87', preset.border, 0.25),
      orbRimStart: mix('#ffffff', preset.highlight, 0.25),
      orbRimMid: mix(preset.secondary, '#a8c7e0', 0.28),
      orbRimEndConnected: mix(preset.highlight, '#d4eeff', 0.30),
      orbRimEndDisconnected: mix('#667e94', preset.border, 0.28),
      orbGridConnected: mix(preset.highlight, '#dceeff', 0.30),
      orbGridDisconnected: mix('#8da6bd', preset.secondary, 0.25),
      orbLandConnected: mix(preset.highlight, '#ffffff', 0.26),
      orbLandDisconnected: mix('#9ab4cb', preset.highlight, 0.24),
      orbLimb: glassPage,
      orbShadow: glassPage,
      orbPowerStartConnected: mix(preset.primary, '#355f7d', 0.16),
      orbPowerStartDisconnected: mix('#34485c', preset.border, 0.28),
      orbPowerEnd: glassPanel,
      orbPowerIcon: mix(preset.highlight, '#ffffff', 0.76),
      orbSatellitePanel: glassPanel,
      orbSatelliteBody: glassRaised,
      orbSatelliteTints: [mix(preset.highlight, '#e8f5ff', 0.28), glassAccent, mix('#d6ecff', preset.highlight, 0.40)],
      orbPinFill: mix(preset.highlight, '#ffffff', 0.25),
      orbPinCore: glassSoft,
    };
    const tokens: ActiveLayoutPalette = {
      ...base,
      layoutTheme: 'glass',
      colorScheme: safeScheme,
      ink: glassInk,
      muted: glassMuted,
      page: glassPage,
      panel: glassPanel,
      panelAlt: glassPanelAlt,
      raised: glassRaised,
      line: glassLine,
      accent: glassAccent,
      accentSoft: glassSoft,
      nav: glassNav,
      field: glassField,
      hero: mix('#121d27', preset.soft, 0.34),
      heroInk: glassInk,
      heroMuted: glassMuted,
      navActive: glassSoft,
      navActiveInk: mix(preset.highlight, '#ffffff', 0.18),
      map: glassField,
      mapLine: mix('#314456', preset.border, 0.26),
      mapNode: glassRaised,
      mapNodeLine: mix('#3e5770', preset.border, 0.28),
      mapInk: glassInk,
      mapMuted: glassMuted,
      isNeon: false,
      isDark: true,
      isGlass: true,
      glass: glassTokens,
      actionInk: darkActionInk(glassAccent, glassPage),
      mapAccent: glassAccent,
      homeVisual,
    };
    activePalettes.set(key, tokens);
    return tokens;
  }

  // --- Neon (Dark operational, restrained scheme-tinted neutral ramp) ---
  const neonPage = reference ? '#070E0E' : mix(preset.page, '#0b0e11', 0.26);
  const neonPanel = reference ? '#141E22' : mix(preset.panel, '#15191e', 0.26);
  const neonPanelAlt = reference ? '#111B1D' : mix(preset.panelAlt, '#181d23', 0.24);
  const neonRaised = reference ? '#1A292D' : mix(preset.panelRaised, '#20262e', 0.24);
  const neonNav = reference ? '#091313' : mix(preset.sidebar, '#0c1014', 0.26);
  const neonField = reference ? '#0D181A' : mix(preset.field, '#0f1318', 0.26);
  const neonSoft = reference ? '#0D2B2A' : mix(preset.soft, '#181e24', 0.18);
  const neonLine = reference ? '#233438' : mix(neonPanel, preset.border, 0.44);
  const neonAccent = reference ? '#1ED7B5' : preset.secondary;
  const neonInk = reference ? '#f0f7f5' : mix('#eff2f5', preset.highlight, 0.14);
  const neonMuted = reference ? '#9ab0b3' : mix('#9aa4ad', preset.highlight, 0.12);
  const neonUpload = safeScheme === 'teal' || safeScheme === 'mint' ? '#818cf8' : preset.secondary;
  const neonBorderTint = mix(preset.border, neonMuted, 0.22);
  const homeVisual: HomeVisualPalette = {
    dashboardBg: neonPage,
    dashboardShade: mix(preset.pageMid, '#10151a', 0.22),
    cardSurface: rgba(neonPanel, 0.88),
    serverSurface: rgba(neonPanelAlt, 0.86),
    cardBorder: rgba(neonBorderTint, 0.42),
    metaSurface: rgba(neonPanel, 0.82),
    badgeSurface: rgba(preset.secondary, 0.13),
    gridStroke: neonBorderTint,
    trackOff: neonRaised,
    trackOn: reference ? '#18594b' : mix(neonRaised, preset.primary, 0.44),
    connectedColor: '#34d399',
    connectingColor: neonAccent,
    failedColor: base.danger,
    uploadColor: neonUpload,
    downPoint: '#a0fbe0',
    upPoint: mix(neonUpload, '#ffffff', 0.30),
    sharedPoint: preset.highlight,
    mapLandDot: mix(preset.secondary, preset.border, 0.24),
    mapLandDotDim: mix(preset.border, neonRaised, 0.35),
    mapMarker: preset.secondary,
    mapShade: neonPage,
    orbHaloInnerConnected: preset.highlight,
    orbHaloInnerDisconnected: mix(preset.secondary, preset.border, 0.35),
    orbHaloOuterConnected: preset.primary,
    orbHaloOuterDisconnected: preset.border,
    orbBodyConnected: [mix(preset.highlight, '#ffffff', 0.35), preset.primary, neonSoft, neonPanel, neonPage],
    orbBodyDisconnected: [mix(preset.secondary, neonRaised, 0.45), mix(preset.border, neonPanel, 0.45), neonPanelAlt, neonPanel, neonPage],
    orbBounceConnected: preset.secondary,
    orbBounceDisconnected: preset.border,
    orbRimStart: mix(preset.highlight, '#ffffff', 0.55),
    orbRimMid: preset.secondary,
    orbRimEndConnected: preset.highlight,
    orbRimEndDisconnected: preset.border,
    orbGridConnected: preset.highlight,
    orbGridDisconnected: preset.secondary,
    orbLandConnected: mix(preset.highlight, '#ffffff', 0.20),
    orbLandDisconnected: mix(preset.secondary, preset.highlight, 0.25),
    orbLimb: neonPage,
    orbShadow: neonPage,
    orbPowerStartConnected: preset.primary,
    orbPowerStartDisconnected: preset.border,
    orbPowerEnd: neonPanel,
    orbPowerIcon: mix(preset.highlight, '#ffffff', 0.72),
    orbSatellitePanel: neonPanel,
    orbSatelliteBody: neonRaised,
    orbSatelliteTints: [preset.highlight, preset.secondary, mix(preset.highlight, '#ffffff', 0.35)],
    orbPinFill: preset.highlight,
    orbPinCore: neonSoft,
  };
  const tokens: ActiveLayoutPalette = {
    ...base,
    layoutTheme: 'neon',
    colorScheme: safeScheme,
    ink: neonInk,
    muted: neonMuted,
    controlRadius: 16,
    page: neonPage,
    panel: neonPanel,
    panelAlt: neonPanelAlt,
    raised: neonRaised,
    line: neonLine,
    accent: neonAccent,
    accentSoft: neonSoft,
    nav: neonNav,
    field: neonField,
    hero: reference ? base.hero : neonSoft,
    heroInk: neonInk,
    heroMuted: neonMuted,
    navActive: neonSoft,
    navActiveInk: preset.highlight,
    map: neonField,
    mapLine: reference ? base.mapLine : neonLine,
    mapNode: neonRaised,
    mapNodeLine: reference ? base.mapNodeLine : neonBorderTint,
    mapInk: neonInk,
    mapMuted: neonMuted,
    isNeon: true,
    isDark: true,
    isGlass: false,
    actionInk: darkActionInk(neonAccent, neonPage),
    mapAccent: preset.secondary,
    homeVisual,
  };
  activePalettes.set(key, tokens);
  return tokens;
}

export type LatencyTone = 'good' | 'medium' | 'bad' | 'muted' | 'connected';
export type LatencyColors = { text: string; bg: string; border: string };

export function latencyToneForMs(ms: number): 'good' | 'medium' | 'bad' {
  return ms < 250 ? 'good' : ms <= 600 ? 'medium' : 'bad';
}

// Keep semantic latency status colors (green / amber / red) legible and
// invariant across all Neon, Atlas, and Glass color schemes.
export function getLatencyColors(palette: ActiveLayoutPalette, tone: LatencyTone): LatencyColors {
  const dark = isDarkPalette(palette);
  if (tone === 'connected') {
    return dark
      ? { text: palette.success, bg: '#0e2d24', border: palette.success }
      : { text: palette.success, bg: '#e3eee6', border: palette.success };
  }
  if (tone === 'good') {
    return dark
      ? { text: palette.success, bg: '#0e2b24', border: '#276b59' }
      : { text: palette.success, bg: '#e5efe8', border: '#86ab92' };
  }
  if (tone === 'medium') {
    return dark
      ? { text: '#f5c451', bg: '#2c220e', border: '#7b5f1e' }
      : { text: '#7c4f00', bg: '#f2e8d2', border: '#c4a46a' };
  }
  if (tone === 'bad') {
    return { text: palette.danger, bg: palette.dangerSoft, border: palette.danger };
  }
  return { text: palette.muted, bg: palette.panelAlt, border: palette.line };
}

// Ping values follow the selected color scheme; the badge surface and border
// continue to communicate the latency state through getLatencyColors().
export function getLatencyValueColor(palette: ActiveLayoutPalette, tone: LatencyTone): string {
  return tone === 'muted' ? palette.muted : palette.accent;
}
