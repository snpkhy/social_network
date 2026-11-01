// ESLint here includes eslint-plugin-prettier, so --fix also formats.
// The generated Prisma client is committed as `prisma generate` writes it:
// Prettier would reformat it, so the next regeneration shows a huge diff.
const isGenerated = (file) =>
  file.replaceAll('\\', '/').includes('/src/generated/');

const config = {
  '*.ts': 'eslint --no-warn-ignored --fix',
  '*.{js,mjs,json}': (files) => {
    const toFormat = files.filter((file) => !isGenerated(file));
    return toFormat.length
      ? `prettier --write --ignore-unknown ${toFormat.map((file) => JSON.stringify(file)).join(' ')}`
      : [];
  },
};

export default config;
