import { config as baseConfig } from "@repo/eslint-config/base";

// Code here runs on web, iOS and Android. DOM *types* stay available (CryptoKey,
// Blob, RTCPeerConnection), but browser globals and platform modules come in only
// through adapters the app passes in.
/** @type {import("eslint").Linter.Config} */
export default [
  ...baseConfig,
  {
    files: ["src/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        ...[
          "window",
          "document",
          "localStorage",
          "sessionStorage",
          "navigator",
          "location",
        ].map((name) => ({
          name,
          message: "Platform API: pass it in through an adapter.",
        })),
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["react-native", "react-native/*", "expo", "expo-*"],
              message: "Native code belongs in the app.",
            },
            {
              group: ["next", "next/*"],
              message: "Next.js code belongs in apps/web.",
            },
            { group: ["node:*"], message: "Node APIs do not exist on phones." },
          ],
        },
      ],
    },
  },
];
