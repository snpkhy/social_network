// ESLint here includes eslint-plugin-prettier, so --fix also formats.
const config = {
  '*.ts': 'eslint --no-warn-ignored --fix',
  '*.{js,mjs,json}': 'prettier --write --ignore-unknown',
};

export default config;
