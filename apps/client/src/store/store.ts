import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { sessionReducer } from './sessionSlice';

// Слайси чатів, закріплених тощо прийдуть з @repo/client-core (S2 + S3);
// тоді додати їх сюди поруч із session.
export function makeStore() {
  return configureStore({
    reducer: { session: sessionReducer },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
