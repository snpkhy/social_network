const config = {
  '*.{ts,tsx,mts,js,cjs,mjs}': [
    'eslint --no-warn-ignored --fix',
    'prettier --write',
  ],
  '*.json': 'prettier --write',
};

export default config;
