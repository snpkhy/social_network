// Runs on `git commit` (via .husky/pre-commit) for staged files only.
// Each workspace has its own lint-staged.config.mjs (ESLint needs to run from the
// workspace folder to find its eslint.config.mjs); lint-staged uses the closest
// config to every file and runs its tasks in that folder. This root config covers
// everything outside those workspaces (packages/types, scripts, configs, workflows).
const config = {
  "*.{ts,tsx,js,mjs,cjs,json,yml,yaml}": "prettier --write --ignore-unknown",
};

export default config;
