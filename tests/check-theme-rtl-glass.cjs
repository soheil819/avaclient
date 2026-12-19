const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
function loadTsx(file, lookup) {
  const exports = {};
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.React,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  vm.runInNewContext(out, { exports, require: lookup, console });
  return exports;
}

const el = (type, props, ...children) => ({ type, props: props || {}, children });
const flat = (node) => {
  if (!node) return [];
  if (Array.isArray(node)) return node.flatMap(flat);
  if (typeof node !== 'object') return [];
  if (typeof node.type === 'function') {
    return flat(node.type(node.props));
  }
  return [node, ...(node.children || []).flatMap(flat)];
};
const flattenStyle = (style) => {
  if (!style) return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
  return typeof style === 'function' ? flattenStyle(style({ pressed: false })) : typeof style === 'object' ? style : {};
};

const ReactMock = {
  __esModule: true,
  default: {
    createElement: el,
    Fragment: ({ children }) => children,
    useState: (init) => [typeof init === 'function' ? init() : init, () => {}],
    useEffect: () => {},
    useRef: (v) => ({ current: v }),
    useMemo: (f) => f(),
  },
};

const RNMock = {
  Keyboard: { dismiss: () => {} },
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  Modal: 'Modal',
  Platform: { OS: 'android' },
  Pressable: 'Pressable',
  ScrollView: 'ScrollView',
  StyleSheet: { create: (x) => x, hairlineWidth: 1 },
  View: 'View',
  useWindowDimensions: () => ({ width: 390, height: 844, fontScale: 1 }),
};

const SvgMock = { __esModule: true, default: 'Svg', Path: 'Path' };
const themeMod = require(path.join(root, 'AvaTheme.ts'));
const langMod = require(path.join(root, 'AppLanguage.ts'));
const adminTrMod = loadTsx('AdminTranslations.ts', (n) => (n === './AppLanguage' ? langMod : undefined));
const compTrMod = loadTsx('ComponentTranslations.ts', (n) => (n === './AppLanguage' ? langMod : undefined));

const headerRequires = (name) => ({
  react: ReactMock,
  'react-native': RNMock,
  'react-native-svg': SvgMock,
  './AvaText': { Text: 'Text', ControlLabel: 'ControlLabel', avaFontFamily: 'BYekan', kurdishFontFamily: 'NotoSansArabicAva' },
  './AvaTheme': themeMod,
})[name];

const HeaderControl = loadTsx('HeaderControl.tsx', headerRequires).default;

// 1. Verify HeaderControl mirrors back chevron in RTL vs LTR and uses Glass surface tokens
const glassPalette = themeMod.getLayoutTokens('glass', 'teal');
const ltrHeader = flat(HeaderControl({ label: 'Back', icon: 'back', rtl: false, palette: glassPalette, onPress: () => {} }));
const rtlHeader = flat(HeaderControl({ label: 'بازگشت', icon: 'back', rtl: true, palette: glassPalette, onPress: () => {} }));
assert.equal(ltrHeader.find((n) => n.type === 'Path').props.d, 'm14.5 6-6 6 6 6');
assert.equal(rtlHeader.find((n) => n.type === 'Path').props.d, 'm9.5 6 6 6-6 6');
const glassBtnStyle = flattenStyle(ltrHeader.find((n) => n.type === 'Pressable').props.style);
assert.equal(glassBtnStyle.backgroundColor, glassPalette.glass.cardAlt);
assert.equal(glassBtnStyle.borderColor, glassPalette.glass.border);

// 2. Verify SharedSettings renders Neon, Atlas, and optional Glass in Persian RTL and English LTR
const settingsRequires = (name) => ({
  react: ReactMock,
  'react-native': RNMock,
  'react-native-svg': SvgMock,
  './AppLanguage': langMod,
  './AdminTranslations': adminTrMod,
  './ComponentTranslations': compTrMod,
  './HeaderControl': { __esModule: true, default: HeaderControl },
  './AvaText': { Text: 'Text', ControlLabel: 'ControlLabel', avaFontFamily: 'BYekan', kurdishFontFamily: 'NotoSansArabicAva' },
  './AvaConnectionOrb': { useReduceMotion: () => false },
  'expo-status-bar': { StatusBar: 'StatusBar' },
  'react-native-safe-area-context': { SafeAreaView: 'SafeAreaView' },
  './AvaTheme': themeMod,
})[name];

const SharedSettings = loadTsx('SharedSettings.tsx', settingsRequires).default;

for (const lang of ['fa', 'en']) {
  const calls = [];
  const tree = flat(
    SharedSettings({
      visible: true,
      onClose: () => {},
      layoutTheme: 'glass',
      colorScheme: 'violet',
      onSelectTheme: (layout, scheme) => calls.push([layout, scheme]),
      language: lang,
    }),
  );

  // All 3 layouts and all 8 color schemes must render
  for (const id of ['neon', 'atlas', 'glass']) {
    const radio = tree.find((n) => n.props.testID === `ava-theme-layout-${id}`);
    assert.ok(radio, `Missing layout radio ${id} in ${lang}`);
    assert.equal(radio.props.accessibilityState.checked, id === 'glass');
  }
  for (const scheme of themeMod.colorSchemes) {
    const radio = tree.find((n) => n.props.testID === `ava-theme-scheme-${scheme.id}`);
    assert.ok(radio, `Missing scheme radio ${scheme.id} in ${lang}`);
    assert.equal(radio.props.accessibilityState.checked, scheme.id === 'violet');
  }

  // Trigger selecting Glass + Amber and Atlas + Violet
  tree.find((n) => n.props.testID === 'ava-theme-layout-atlas').props.onPress();
  tree.find((n) => n.props.testID === 'ava-theme-scheme-amber').props.onPress();
  assert.deepEqual(calls, [
    ['atlas', 'violet'],
    ['glass', 'amber'],
  ]);

  // Verify RTL vs LTR header direction
  const radiogroups = tree.filter((n) => n.props.accessibilityRole === 'radiogroup');
  assert.ok(radiogroups.length >= 2, `Expected layout + scheme radiogroups in ${lang}`);
  const layoutGroupStyle = flattenStyle(radiogroups[0].props.style);
  assert.equal(layoutGroupStyle.flexDirection, lang === 'fa' ? 'row-reverse' : 'row', `Expected ${lang} radiogroup direction`);
}

console.log('Theme RTL/LTR, HeaderControl mirroring, and SharedSettings Neon/Atlas/Glass selection verified.');
