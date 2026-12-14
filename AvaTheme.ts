export type LayoutTheme = 'neon' | 'atlas';

// Mirrors the panel's two layout themes: neon keeps the live/glowing mesh
// language, while atlas uses the warm-paper map layout from visual-theme.css.
export type LayoutPalette = {
  page: string; panel: string; panelAlt: string; raised: string; ink: string; muted: string;
  line: string; accent: string; accentSoft: string; nav: string; field: string; danger: string;
  success: string; dangerSoft: string; hero: string; heroInk: string; heroMuted: string;
  navActive: string; navActiveInk: string; map: string; mapLine: string; mapNode: string;
  mapNodeLine: string; mapInk: string; mapMuted: string; surfaceRadius: number; controlRadius: number;
};

export const layoutTokens: Record<LayoutTheme, LayoutPalette> = {
  neon: { page: '#07100f', panel: '#0d1c1a', panelAlt: '#10221f', raised: '#142a26', ink: '#e8f7f2', muted: '#91aaa4', line: '#193b37', accent: '#23ddc6', accentSoft: '#10332f', nav: '#071310', field: '#091715', danger: '#ff9b9b', success: '#65e0bb', dangerSoft: '#29191e', hero: '#0b2925', heroInk: '#e8f7f2', heroMuted: '#a6c4bb', navActive: '#10332f', navActiveInk: '#88f1dd', map: '#091715', mapLine: '#34524a', mapNode: '#142a26', mapNodeLine: '#2c594f', mapInk: '#e8f7f2', mapMuted: '#91aaa4', surfaceRadius: 18, controlRadius: 12 },
  // The panel's Atlas layout is warm paper chrome; its world/mesh canvases stay dark for contrast.
  atlas: { page: '#eeeee7', panel: '#f5f4ed', panelAlt: '#f0efe8', raised: '#e5e4db', ink: '#1b201d', muted: '#5d6256', line: '#c9cabe', accent: '#42634e', accentSoft: '#e5e4db', nav: '#e5e5dc', field: '#faf9f3', danger: '#914b40', success: '#41634d', dangerSoft: '#f1e7e3', hero: '#1b2420', heroInk: '#f3f0e5', heroMuted: '#aab9a8', navActive: '#1b201d', navActiveInk: '#f3f0e5', map: '#1b2420', mapLine: '#38443b', mapNode: '#26332b', mapNodeLine: '#526452', mapInk: '#f3f0e5', mapMuted: '#b7c1b2', surfaceRadius: 18, controlRadius: 16 },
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
  // Retain the web preset's hue, but darken it as needed for legible small labels
  // and white text on filled accents against the Atlas warm-paper chrome.
  for (let darkness = 0; darkness <= 0.8; darkness += 0.04) {
    const candidate = mix(primary, '#000000', darkness);
    if (contrast(candidate, against) >= 4.5 && contrast(candidate, '#ffffff') >= 4.5) return candidate;
  }
  return mix(primary, '#000000', 0.8);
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
  colorScheme: ColorScheme;
  actionInk: string;
  mapAccent: string;
  isNeon: boolean;
  homeVisual: HomeVisualPalette;
};
const activePalettes = new Map<string, ActiveLayoutPalette>();

export function getLayoutTokens(layout: LayoutTheme, colorScheme: ColorScheme = defaultColorScheme): ActiveLayoutPalette {
  const key = `${layout}/${colorScheme}`;
  const cached = activePalettes.get(key);
  if (cached) return cached;
  const preset = colorSchemes.find(color => color.id === colorScheme) ?? colorSchemes[0];
  const base = layoutTokens[layout];
  // Atlas fixes its warm-paper surfaces and dark map; Neon uses each preset's
  // original panel/page surfaces just like the web app. Never recolor errors.
  const reference = colorScheme === 'teal';
  const atlasSoft = mix(base.panel, preset.primary, 0.12);
  const atlasAccent = atlasAction(preset.primary, atlasSoft);
  const neonPage = reference ? '#070E0E' : preset.page;
  const neonPanel = reference ? '#141E22' : preset.panel;
  const neonPanelAlt = reference ? '#111B1D' : preset.panelAlt;
  const neonRaised = reference ? '#1A292D' : preset.panelRaised;
  const neonAccent = reference ? '#1ED7B5' : preset.secondary;
  const neonUpload = colorScheme === 'teal' || colorScheme === 'mint' ? '#818cf8' : preset.secondary;
  const homeVisual: HomeVisualPalette = layout === 'atlas' ? {
    dashboardBg: base.page,
    dashboardShade: atlasSoft,
    cardSurface: base.panel,
    serverSurface: base.panel,
    cardBorder: base.line,
    metaSurface: 'rgba(245,244,237,.90)',
    badgeSurface: base.panelAlt,
    gridStroke: base.muted,
    trackOff: base.line,
    trackOn: atlasSoft,
    connectedColor: base.success,
    connectingColor: atlasAccent,
    failedColor: base.danger,
    uploadColor: '#9a6728',
    downPoint: base.success,
    upPoint: '#9a6728',
    sharedPoint: base.ink,
    mapLandDot: atlasAccent,
    mapLandDotDim: base.muted,
    mapMarker: atlasAccent,
    mapShade: base.page,
    orbHaloInnerConnected: atlasAccent,
    orbHaloInnerDisconnected: atlasAccent,
    orbHaloOuterConnected: base.muted,
    orbHaloOuterDisconnected: base.muted,
    orbBodyConnected: ['#fbfcf4', '#dde8df', '#c5d6ca', '#b4c5b8', '#9bb0a2'],
    orbBodyDisconnected: ['#fbfcf4', '#e4e7df', '#cfd5cc', '#b4c5b8', '#9bb0a2'],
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
    orbPowerIcon: '#e9fffb',
    orbSatellitePanel: '#2b3831',
    orbSatelliteBody: '#394a40',
    orbSatelliteTints: [atlasAccent, '#6d8274', '#8ea395'],
    orbPinFill: atlasAccent,
    orbPinCore: '#fbfff8',
  } : {
    dashboardBg: neonPage,
    dashboardShade: preset.pageMid,
    cardSurface: rgba(neonPanel, 0.88),
    serverSurface: rgba(neonPanelAlt, 0.86),
    cardBorder: rgba(preset.border, 0.50),
    metaSurface: rgba(neonPanel, 0.76),
    badgeSurface: rgba(preset.secondary, 0.14),
    gridStroke: preset.border,
    trackOff: neonRaised,
    trackOn: '#18594b',
    connectedColor: '#34d399',
    connectingColor: neonAccent,
    failedColor: base.danger,
    uploadColor: neonUpload,
    downPoint: '#a0fbe0',
    upPoint: mix(neonUpload, '#ffffff', 0.30),
    sharedPoint: preset.highlight,
    mapLandDot: mix(preset.secondary, preset.border, 0.22),
    mapLandDotDim: mix(preset.border, neonRaised, 0.35),
    mapMarker: preset.secondary,
    mapShade: neonPage,
    orbHaloInnerConnected: preset.highlight,
    orbHaloInnerDisconnected: mix(preset.secondary, preset.border, 0.35),
    orbHaloOuterConnected: preset.primary,
    orbHaloOuterDisconnected: preset.border,
    orbBodyConnected: [mix(preset.highlight, '#ffffff', 0.35), preset.primary, preset.soft, neonPanel, neonPage],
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
    orbPinCore: preset.soft,
  };
  const tokens: ActiveLayoutPalette = layout === 'atlas' ? {
    ...base,
    colorScheme,
    accent: atlasAccent,
    accentSoft: atlasSoft,
    navActive: atlasSoft,
    navActiveInk: base.ink,
    isNeon: false,
    actionInk: '#ffffff',
    mapAccent: preset.secondary,
    homeVisual,
  } : {
    ...base,
    colorScheme,
    ink:'#f1f8f6', muted:'#9bb0b3', controlRadius:16,
    page: neonPage,
    panel: neonPanel,
    panelAlt: neonPanelAlt,
    raised: neonRaised,
    line: reference ? '#26373B' : preset.line,
    accent: neonAccent,
    accentSoft: reference ? '#0D2B2A' : preset.soft,
    nav: reference ? '#091313' : preset.sidebar,
    field: reference ? '#0D181A' : preset.field,
    hero: colorScheme === 'teal' ? base.hero : preset.soft,
    navActive: preset.soft,
    navActiveInk: preset.highlight,
    map: preset.field,
    mapLine: colorScheme === 'teal' ? base.mapLine : preset.border,
    mapNode: preset.panelRaised,
    mapNodeLine: colorScheme === 'teal' ? base.mapNodeLine : preset.border,
    isNeon: true,
    actionInk: preset.page,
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
// invariant across all Neon/Atlas color schemes.
export function getLatencyColors(palette: ActiveLayoutPalette, tone: LatencyTone): LatencyColors {
  if (tone === 'connected') {
    return palette.isNeon
      ? { text: palette.success, bg: '#0e2d24', border: palette.success }
      : { text: palette.success, bg: '#e3eee6', border: palette.success };
  }
  if (tone === 'good') {
    return palette.isNeon
      ? { text: palette.success, bg: '#0e2b24', border: '#276b59' }
      : { text: palette.success, bg: '#e5efe8', border: '#86ab92' };
  }
  if (tone === 'medium') {
    return palette.isNeon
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
