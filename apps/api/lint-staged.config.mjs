// ESLint here includes eslint-plugin-prettier, so --fix also formats.
export default {
  '*.ts': 'eslint --no-warn-ignored --fix',
  '*.{js,mjs,json}': 'prettier --write --ignore-unknown',
};
