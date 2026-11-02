// NativeWind 5 RC на Android не малює `bg-<колір>/<альфа>`, коли колір в oklch
// (так зберігає палітру Tailwind v4). Генерує ту саму палітру в hex:
//   node scripts/gen-hex-palette.cjs
// → src/theme/palette.css (тема NativeWind) і src/theme/colors.ts (ті самі кольори
// для пропсів: градієнти, placeholderTextColor). Перезапускати після оновлення tailwindcss.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const resolveFrom = (m, from) => require.resolve(m, { paths: [from] });
const themeCss = fs.readFileSync(
  resolveFrom('tailwindcss/theme.css', root),
  'utf8',
);
// colorjs.io — залежність react-native-css, окремо не ставимо
const Color = require(
  resolveFrom(
    'colorjs.io',
    path.dirname(resolveFrom('react-native-css/package.json', root)),
  ),
).default;

const colors = [];
for (const m of themeCss.matchAll(
  /--color-([a-z]+-\d+):\s*(oklch\([^)]*\))/g,
)) {
  const hex = new Color(m[2]).to('srgb').toGamut().toString({ format: 'hex' });
  colors.push([m[1], hex]);
}

const header =
  'Згенеровано scripts/gen-hex-palette.cjs з tailwindcss/theme.css — не редагувати';
const css = [
  `/* ${header} */`,
  '@theme {',
  ...colors.map(([name, hex]) => `  --color-${name}: ${hex};`),
  '}',
  '',
];
const ts = [
  `// ${header}`,
  'export const colors = {',
  ...colors.map(([name, hex]) => `  '${name}': '${hex}',`),
  '} as const;',
  '',
  'export type ColorName = keyof typeof colors;',
  '',
];
fs.writeFileSync(path.join(root, 'src/theme/palette.css'), css.join('\n'));
fs.writeFileSync(path.join(root, 'src/theme/colors.ts'), ts.join('\n'));
