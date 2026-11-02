import { useEffect } from 'react';
import { selectSessionStatus, sessionRestored } from '../store/sessionSlice';
import { useAppDispatch, useAppSelector } from '../store/store';
import { restoreSession } from './session';

/** Один раз на старті вирішує, чи є сесія; повертає поточний статус. */
export function useRestoreSession() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectSessionStatus);

  useEffect(() => {
    restoreSession()
      .then((hasSession) => dispatch(sessionRestored(hasSession)))
      .catch((error: unknown) => {
        // API недоступний або сховище ключів не відповіло — показуємо вхід.
        console.warn('Session restore failed', error);
        dispatch(sessionRestored(false));
      });
  }, [dispatch]);

  return status;
}
