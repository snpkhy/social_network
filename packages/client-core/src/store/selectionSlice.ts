import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface SelectionState {
  isSelecting: boolean;
  selectedIds: string[];
}

const initialState: SelectionState = {
  isSelecting: false,
  selectedIds: [],
};

const selectionSlice = createSlice({
  name: "selection",
  initialState,
  reducers: {
    /** Enter select mode and optionally pre-select the first message */
    enterSelectMode: (state, action: PayloadAction<string | undefined>) => {
      state.isSelecting = true;
      if (action.payload && !state.selectedIds.includes(action.payload)) {
        state.selectedIds = [action.payload];
      }
    },
    toggleSelected: (state, action: PayloadAction<string>) => {
      const id = action.payload;
      const idx = state.selectedIds.indexOf(id);
      if (idx === -1) {
        state.selectedIds.push(id);
      } else {
        state.selectedIds.splice(idx, 1);
      }
    },
    clearSelection: (state) => {
      state.isSelecting = false;
      state.selectedIds = [];
    },
  },
});

export const { enterSelectMode, toggleSelected, clearSelection } =
  selectionSlice.actions;
export default selectionSlice.reducer;
