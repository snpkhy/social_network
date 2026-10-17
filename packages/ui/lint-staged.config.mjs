export default {
  "*.{ts,tsx,js,mjs}": ["eslint --no-warn-ignored --fix", "prettier --write"],
  "*.json": "prettier --write",
};
