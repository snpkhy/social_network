// Nest's default webpack config marks everything in apps/api/node_modules as
// external. With pnpm, workspace packages (@repo/*) are linked there too, but
// they ship TypeScript sources, so they must be bundled (resolved through the
// tsconfig paths) as they were when npm hoisted them to the root.
const nodeExternals = require('webpack-node-externals');

module.exports = (options) => ({
  ...options,
  externals: [nodeExternals({ allowlist: [/^@repo\//] })],
});
