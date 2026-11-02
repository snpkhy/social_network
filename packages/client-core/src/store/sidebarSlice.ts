import { createSlice } from "@reduxjs/toolkit";

export interface SidebarState {
  isCollapsed: boolean;
  isInstant: boolean;
}

const initialState: SidebarState = {
  isCollapsed: false,
  isInstant: false,
};

const sidebarSlice = createSlice({
  name: "sidebar",
  initialState,
  reducers: {
    collapseSidebar(state) {
      state.isCollapsed = true;
      state.isInstant = false; // Smooth transition on collapse as well
    },
    expandSidebar(state) {
      state.isCollapsed = false;
      state.isInstant = false; // Smooth transition on expand
    },
    hydrateSidebar(state, action: { payload: boolean }) {
      state.isCollapsed = action.payload;
      state.isInstant = true; // Instant initial render to prevent layout flash on load
    },
  },
});

export const { collapseSidebar, expandSidebar, hydrateSidebar } =
  sidebarSlice.actions;
export default sidebarSlice.reducer;
