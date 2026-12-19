import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  colorSchemes,
  defaultColorScheme,
  defaultLayoutTheme,
  getLayoutTokens,
  layoutThemeIds,
  resolveCardSurface,
  resolveStoredTheme,
} from './AvaTheme.ts';

const dir = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => fs.readFileSync(path.join(dir, file), 'utf8');

const accentsToVerify = ['blue', 'amber', 'rose'];

test('Neon active palette propagates distinct colors across blue and two non-blue accents (connected & disconnected)', () => {
  const palettes = Object.fromEntries(
    accentsToVerify.map((id) => [id, getLayoutTokens('neon', id)])
  );

  const fields = [
    'dashboardBg',
    'dashboardShade',
    'cardSurface',
    'serverSurface',
    'cardBorder',
    'gridStroke',
    'mapLandDot',
    'mapMarker',
    'mapShade',
    'orbHaloInnerConnected',
    'orbHaloInnerDisconnected',
    'orbHaloOuterConnected',
    'orbHaloOuterDisconnected',
    'orbBounceConnected',
    'orbBounceDisconnected',
    'orbRimMid',
    'orbRimEndConnected',
    'orbRimEndDisconnected',
    'orbGridConnected',
    'orbGridDisconnected',
    'orbLandConnected',
    'orbLandDisconnected',
    'orbPowerStartConnected',
    'orbPowerStartDisconnected',
    'orbSatellitePanel',
    'orbSatelliteBody',
    'orbPinFill',
  ];

  for (const field of fields) {
    const values = accentsToVerify.map((id) => palettes[id].homeVisual[field]);
    assert.equal(
      new Set(values).size,
      accentsToVerify.length,
      `Expected homeVisual.${field} to differ across blue/amber/rose, got ${JSON.stringify(values)}`
    );
  }

  for (const id of accentsToVerify) {
    const hv = palettes[id].homeVisual;
    assert.equal(hv.orbBodyConnected.length, 5);
    assert.equal(hv.orbBodyDisconnected.length, 5);
    assert.notEqual(hv.orbBodyConnected[1], hv.orbBodyDisconnected[1], `${id} connected vs disconnected orb body should differ`);
    assert.notEqual(hv.orbLandConnected, hv.orbLandDisconnected, `${id} connected vs disconnected orb continents should differ`);
  }
  assert.notEqual(palettes.blue.homeVisual.orbBodyConnected[1], palettes.amber.homeVisual.orbBodyConnected[1]);
  assert.notEqual(palettes.blue.homeVisual.orbBodyDisconnected[1], palettes.rose.homeVisual.orbBodyDisconnected[1]);
  assert.notEqual(palettes.amber.homeVisual.orbSatelliteTints[0], palettes.rose.homeVisual.orbSatelliteTints[0]);
});

test('Semantic green/red connection colors and Atlas warm-paper palette are preserved across all schemes', () => {
  for (const scheme of colorSchemes) {
    const neon = getLayoutTokens('neon', scheme.id);
    assert.equal(neon.isNeon, true);
    assert.equal(neon.homeVisual.connectedColor, '#34d399', `Neon connected green preserved for ${scheme.id}`);
    assert.equal(neon.homeVisual.failedColor, '#ff9b9b', `Neon failed red preserved for ${scheme.id}`);
    assert.equal(neon.homeVisual.connectingColor, neon.accent, `Neon connecting ring follows active accent for ${scheme.id}`);

    const atlas = getLayoutTokens('atlas', scheme.id);
    assert.equal(atlas.isNeon, false);
    assert.equal(atlas.page, '#eeeee7', `Atlas page preserved for ${scheme.id}`);
    assert.equal(atlas.panel, '#f5f4ed', `Atlas panel preserved for ${scheme.id}`);
    assert.equal(atlas.homeVisual.connectedColor, '#41634d', `Atlas connected green preserved for ${scheme.id}`);
    assert.equal(atlas.homeVisual.failedColor, '#914b40', `Atlas failed red preserved for ${scheme.id}`);
    assert.equal(atlas.homeVisual.orbBodyConnected[0], '#fbfcf4');
    assert.equal(atlas.homeVisual.orbLandDisconnected, '#263a32');
  }
});

test('Android home screen components no longer hardcode static blue Neon chrome', () => {
  const orbSrc = read('AvaConnectionOrb.tsx');
  const mapSrc = read('AvaHomeMap.tsx');
  const dashSrc = read('AvaNeonDashboard.tsx');
  const wsSrc = read('VpnWorkspace.tsx');

  for (const forbidden of ['#070b14', '#7698ad']) {
    assert.equal(mapSrc.includes(forbidden), false, `AvaHomeMap.tsx must not hardcode ${forbidden}`);
  }
  for (const forbidden of ['#070b14', '#0e1a2b', 'rgba(118,152,188', 'rgba(13,22,36', '#7193ac']) {
    assert.equal(dashSrc.includes(forbidden), false, `AvaNeonDashboard.tsx must not hardcode ${forbidden}`);
  }
  for (const forbidden of ['#78f2da', '#416daa', '#8fb1d3', '#172c45', '#243f55', '#38bdf8']) {
    assert.equal(orbSrc.includes(forbidden), false, `AvaConnectionOrb.tsx must not hardcode ${forbidden}`);
  }
  assert.equal(wsSrc.includes('#070b14'), false, 'VpnWorkspace.tsx must not hardcode #070b14');
  assert.match(read('App.tsx'), /avatun\.appTheme\.v1/, 'Android theme persistence key remains intact');
});

test('Optional Glass theme is separately selectable, distinct per scheme, has opaque fallbacks, and leaves defaults unchanged', () => {
  assert.deepEqual([...layoutThemeIds], ['neon', 'atlas', 'glass']);
  assert.equal(defaultLayoutTheme, 'neon');
  assert.equal(defaultColorScheme, 'teal');

  // Defaults & legacy persistence unchanged
  assert.deepEqual(resolveStoredTheme(null, null), { layoutTheme: 'neon', colorScheme: 'teal' });
  assert.deepEqual(resolveStoredTheme(null, 'atlas'), { layoutTheme: 'atlas', colorScheme: 'teal' });
  assert.deepEqual(resolveStoredTheme('{"layoutTheme":"glass","colorScheme":"rose"}', null), {
    layoutTheme: 'glass',
    colorScheme: 'rose',
  });
  assert.deepEqual(resolveStoredTheme('{"layoutTheme":"glass","colorScheme":"unknown"}', null), {
    layoutTheme: 'glass',
    colorScheme: 'teal',
  });
  assert.deepEqual(resolveStoredTheme('{not-json', 'atlas'), { layoutTheme: 'atlas', colorScheme: 'teal' });

  const hex6 = /^#[0-9a-f]{6}$/i;
  for (const scheme of colorSchemes) {
    const glass = getLayoutTokens('glass', scheme.id);
    assert.equal(glass.isGlass, true);
    assert.equal(glass.isDark, true);
    assert.equal(glass.isNeon, false);
    assert.ok(glass.glass, `glass tokens defined for ${scheme.id}`);
    // Every base token and explicit opaque fallback must be a readable 6-digit hex color
    for (const token of [
      glass.page,
      glass.panel,
      glass.panelAlt,
      glass.raised,
      glass.nav,
      glass.field,
      glass.glass.opaqueCard,
      glass.glass.opaqueCardAlt,
      glass.glass.opaqueBorder,
    ]) {
      assert.match(token, hex6, `Expected opaque hex fallback for glass/${scheme.id}, got ${token}`);
    }
    const translucent = resolveCardSurface(glass, { translucent: true });
    const opaque = resolveCardSurface(glass, { translucent: false });
    assert.match(translucent.backgroundColor, /^rgba\(/);
    assert.ok(translucent.topHighlight, 'Glass translucent surface carries hairline top highlight');
    assert.match(opaque.backgroundColor, hex6, 'Glass opaque fallback returns solid hex surface');
    assert.equal(opaque.topHighlight, undefined);
  }
});
