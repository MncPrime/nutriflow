// Tema visual do app. Tudo que vem do banco ou do aparelho passa por cleanTheme
// antes de virar CSS: só entram cores hexadecimais, fontes da lista e números nos limites.

export const THEME_TOKENS = [
  ['Base', [['bg', 'Fundo da tela'], ['card', 'Painéis'], ['sunk', 'Campos e áreas rebaixadas'], ['ink', 'Texto principal'], ['mut', 'Texto secundário'], ['line', 'Linhas e bordas']]],
  ['Marca e estados', [['pri', 'Cor principal'], ['onpri', 'Texto sobre a cor principal'], ['acc', 'Contorno de foco'], ['bad', 'Erro e alerta']]],
  ['Categorias de alimento', [['prot', 'Proteína'], ['arroz', 'Arroz e massa'], ['feijao', 'Feijão'], ['tub', 'Legumes e tubérculos'], ['out', 'Outros']]],
];

// Só fontes que já vêm nos aparelhos: o app não baixa fonte nenhuma.
export const THEME_FONTS = {
  sistema: ['Padrão do aparelho', 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif'],
  humanista: ['Humanista', 'Seravek,"Gill Sans Nova",Ubuntu,Calibri,"DejaVu Sans",sans-serif'],
  geometrica: ['Geométrica', 'Avenir,Montserrat,Corbel,"URW Gothic",sans-serif'],
  arredondada: ['Arredondada', 'ui-rounded,"Hiragino Maru Gothic ProN",Quicksand,"Arial Rounded MT Bold",Calibri,sans-serif'],
  serifada: ['Serifada', 'Charter,"Bitstream Charter","Sitka Text",Cambria,Georgia,serif'],
  mono: ['Monoespaçada', 'ui-monospace,"Cascadia Code",Consolas,Menlo,monospace'],
};

export const DEFAULT_THEME = {
  light: { bg: '#F3F5F1', card: '#FFFFFF', sunk: '#E9EDE6', ink: '#15231C', mut: '#56655D', line: '#D5DDD3', pri: '#0F6B4F', onpri: '#FFFFFF', acc: '#B25E00', bad: '#A8271F', prot: '#B8452E', arroz: '#C28A12', feijao: '#6B4330', tub: '#3F7F45', out: '#5E7286' },
  dark: { bg: '#0F1512', card: '#18211C', sunk: '#111815', ink: '#E9F0EB', mut: '#9BABA2', line: '#2A3731', pri: '#4FC596', onpri: '#06231A', acc: '#F0A63A', bad: '#F08A80', prot: '#E27A62', arroz: '#E0B24A', feijao: '#C09077', tub: '#7DBE83', out: '#9DB0C2' },
  fontBody: 'sistema',
  fontDisplay: 'sistema',
  fontScale: 100,
  radius: 22,
  pill: true,
  iconWidth: 1.8,
};

export const isHexColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

const bounded = (value, min, max, fallback) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

export function cleanTheme(source) {
  const theme = structuredClone(DEFAULT_THEME);
  if (!source || typeof source !== 'object') return theme;
  for (const mode of ['light', 'dark']) {
    for (const token of Object.keys(theme[mode])) {
      if (isHexColor(source[mode]?.[token])) theme[mode][token] = source[mode][token].toUpperCase();
    }
  }
  for (const key of ['fontBody', 'fontDisplay']) {
    if (Object.hasOwn(THEME_FONTS, source[key])) theme[key] = source[key];
  }
  theme.fontScale = bounded(source.fontScale, 100, 125, DEFAULT_THEME.fontScale);
  theme.radius = bounded(source.radius, 0, 28, DEFAULT_THEME.radius);
  theme.iconWidth = bounded(source.iconWidth, 1.2, 2.6, DEFAULT_THEME.iconWidth);
  theme.pill = source.pill !== false;
  return theme;
}

const luminance = hex => [1, 3, 5]
  .map(start => parseInt(hex.slice(start, start + 2), 16) / 255)
  .map(channel => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4))
  .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);

export function contrastRatio(first, second) {
  const a = luminance(first), b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export const MIN_CONTRAST = 4.5;
const CONTRAST_PAIRS = [
  ['ink', 'bg', 'Texto principal no fundo'],
  ['ink', 'card', 'Texto principal nos painéis'],
  ['mut', 'bg', 'Texto secundário no fundo'],
  ['mut', 'card', 'Texto secundário nos painéis'],
  ['pri', 'card', 'Cor principal em texto e links'],
  ['onpri', 'pri', 'Texto dos botões'],
  ['bad', 'card', 'Mensagens de erro'],
];

export const themeContrast = palette => CONTRAST_PAIRS.map(([front, back, label]) => {
  const ratio = contrastRatio(palette[front], palette[back]);
  return { label, front: palette[front], back: palette[back], ratio, ok: ratio >= MIN_CONTRAST };
});

export function themeCss(source) {
  const theme = cleanTheme(source);
  const colors = palette => Object.entries(palette).map(([token, value]) => `--${token}:${value}`).join(';');
  const medium = Math.round(theme.radius * 0.64);
  return `:root{${colors(theme.light)};--ok:${theme.light.pri};--tray:${theme.light.ink}`
    + `;--font-body:${THEME_FONTS[theme.fontBody][1]};--font-display:${THEME_FONTS[theme.fontDisplay][1]}`
    + `;--fs:${theme.fontScale / 100};--r-l:${theme.radius}px;--r-m:${medium}px;--r-s:${Math.round(theme.radius * 0.36)}px`
    + `;--r-pill:${theme.pill ? '999px' : `${medium}px`};--icon-w:${theme.iconWidth}}`
    + `:root[data-theme=dark]{${colors(theme.dark)};--ok:${theme.dark.pri}}`;
}
