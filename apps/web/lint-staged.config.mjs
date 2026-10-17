// No Prettier here yet: apps/web is not formatted, and formatting it file by file
// would bury real changes in noise. Add 'prettier --write' after a one-time format.
const config = {
  '*.{ts,tsx,js,mjs}': 'eslint --no-warn-ignored --fix',
};

export default config;
