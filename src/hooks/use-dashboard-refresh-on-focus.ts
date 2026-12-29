import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useApp } from '../state/app-state';

export function useDashboardRefreshOnFocus() {
  const { reloadIfStale } = useApp();
  useFocusEffect(
    useCallback(() => {
      void reloadIfStale().catch(() => undefined);
    }, [reloadIfStale]),
  );
}
