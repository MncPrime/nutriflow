import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_THEME, THEME_TOKENS, cleanTheme, contrastRatio, themeContrast, themeCss } from './theme.js';

test('tema ausente ou inválido vira o padrão, sem alterar o original', () => {
  for (const value of [null, undefined, 'x', 3, [], {}]) assert.deepEqual(cleanTheme(value), DEFAULT_THEME);
  cleanTheme(null).light.bg = '#000000';
  assert.equal(DEFAULT_THEME.light.bg, '#F3F5F1');
});

test('aceita cores válidas e descarta o que poderia injetar CSS', () => {
  const theme = cleanTheme({
    light: { pri: '#aa0000', bg: 'red;}body{display:none', extra: '#FFFFFF', ink: ['#000000'] },
    fontBody: 'mono', fontDisplay: 'constructor',
  });
  assert.equal(theme.light.pri, '#AA0000');
  assert.equal(theme.light.bg, DEFAULT_THEME.light.bg);
  assert.equal(theme.light.ink, DEFAULT_THEME.light.ink);
  assert.equal('extra' in theme.light, false);
  assert.equal(theme.fontBody, 'mono');
  assert.equal(theme.fontDisplay, 'sistema');
  assert.doesNotMatch(themeCss({ light: { bg: '#fff;}x{' }, radius: '1px}x{' }), /x\{/);
});

test('números ficam nos limites', () => {
  const theme = cleanTheme({ fontScale: 900, radius: -4, iconWidth: Infinity, pill: false });
  assert.deepEqual([theme.fontScale, theme.radius, theme.iconWidth, theme.pill], [125, 0, 1.8, false]);
  assert.equal(cleanTheme({ radius: null }).radius, 22);
});

test('contraste segue a WCAG e o tema padrão passa nos dois modos', () => {
  assert.equal(contrastRatio('#000000', '#FFFFFF'), 21);
  for (const mode of ['light', 'dark']) {
    assert.deepEqual(themeContrast(DEFAULT_THEME[mode]).filter(pair => !pair.ok), []);
  }
  assert.equal(themeContrast({ ...DEFAULT_THEME.light, pri: '#FFEE88' }).find(pair => pair.label === 'Texto dos botões').ok, false);
});

test('todo token editável existe nas duas paletas e sai no CSS', () => {
  const tokens = THEME_TOKENS.flatMap(([, list]) => list.map(([token]) => token)).sort();
  assert.deepEqual(tokens, Object.keys(DEFAULT_THEME.light).sort());
  assert.deepEqual(tokens, Object.keys(DEFAULT_THEME.dark).sort());
  const css = themeCss({ pill: false, fontScale: 110 });
  for (const token of tokens) assert.equal(css.split(`--${token}:`).length, 3);
  assert.match(css, /--fs:1\.1;/);
  assert.match(css, /--r-pill:14px/);
});
