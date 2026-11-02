// Platform-free client logic shared by the Next.js web app and the Expo app
// (iOS, Android, web): types, pure utilities, Redux slices, E2EE core.
// No DOM, React Native or Node APIs here — platform code goes in through adapters.

// Used only to check that every bundler resolves the package; S2 replaces it
// with the first real exports.
export const CLIENT_CORE_PACKAGE = "@repo/client-core";

export * from "./calls";
