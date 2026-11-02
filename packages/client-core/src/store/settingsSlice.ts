import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type SettingsSection =
  | "profile"
  | "privacy"
  | "general"
  | "appearance"
  | "security"
  | "devices"
  | "language";

export interface SettingsState {
  activeSection: SettingsSection;
}

const initialState: SettingsState = {
  activeSection: "profile",
};

const settingsSlice = createSlice({
  name: "settings",
  initialState,
  reducers: {
    setActiveSection: (state, action: PayloadAction<SettingsSection>) => {
      state.activeSection = action.payload;
    },
  },
});

export const { setActiveSection } = settingsSlice.actions;
export default settingsSlice.reducer;
