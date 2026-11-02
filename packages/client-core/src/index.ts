// Platform-free client logic shared by the Next.js web app and the Expo app
// (iOS, Android, web): types, pure utilities, Redux slices, E2EE core.
// No DOM, React Native or Node APIs here — platform code goes in through adapters.

export * from "./types/chat";

export * from "./utils/avatarColors";
export * from "./utils/duration";
export * from "./utils/emoji";
export * from "./utils/lastSeen";
export * from "./utils/messageUtils";
export * from "./utils/userDisplay";
export * from "./phone/countries";
export * from "./validators/auth";

export * from "./store/store";
export * from "./store/chatsSlice";
export { default as chatsReducer } from "./store/chatsSlice";
export * from "./store/pinnedSlice";
export { default as pinnedReducer } from "./store/pinnedSlice";
export * from "./store/selectionSlice";
export { default as selectionReducer } from "./store/selectionSlice";
export * from "./store/settingsSlice";
export { default as settingsReducer } from "./store/settingsSlice";
export * from "./store/sidebarSlice";
export { default as sidebarReducer } from "./store/sidebarSlice";
