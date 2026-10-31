const config = {
  '*.{ts,tsx,js,mjs}': ['eslint --no-warn-ignored --fix', 'prettier --write'],
  '*.json': 'prettier --write',
};

export default config;
