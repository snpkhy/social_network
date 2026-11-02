import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/**
 * `restoring` — ще не знаємо, чи є сесія (сплеш не ховаємо, маршрути не рендеримо);
 * далі `signedIn` / `signedOut` вирішують, які маршрути доступні (src/app/_layout.tsx).
 */
export type SessionStatus = 'restoring' | 'signedIn' | 'signedOut';

export interface SessionState {
  status: SessionStatus;
}

const initialState: SessionState = { status: 'restoring' };

const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    // Лише перший результат: повторний запуск відновлення (перемонтування,
    // Fast Refresh) не має перекрити вхід чи вихід, що стався після старту.
    sessionRestored(state, action: PayloadAction<boolean>) {
      if (state.status !== 'restoring') return;
      state.status = action.payload ? 'signedIn' : 'signedOut';
    },
    signedIn(state) {
      state.status = 'signedIn';
    },
    signedOut(state) {
      state.status = 'signedOut';
    },
  },
  selectors: {
    selectSessionStatus: (state) => state.status,
  },
});

export const { sessionRestored, signedIn, signedOut } = sessionSlice.actions;
export const { selectSessionStatus } = sessionSlice.selectors;
export const sessionReducer = sessionSlice.reducer;
