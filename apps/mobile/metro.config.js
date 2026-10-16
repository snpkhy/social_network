const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// 1. Дозволяємо Metro стежити за змінами у всьому монорепозиторії (для packages/*)
config.watchFolders = [monorepoRoot];

// 2. Вказуємо правильні шляхи до node_modules для локального та кореневого рівнів
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

module.exports = config;
