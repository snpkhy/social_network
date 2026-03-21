'use client';

import { createContext, useContext, type ReactNode } from 'react';

export type SettingsChromeValue = {
  onMobileBack?: () => void;
  mobileSectionTitle?: string;
};

const SettingsChromeContext = createContext<SettingsChromeValue>({});

export function SettingsChromeProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: SettingsChromeValue;
}) {
  return (
    <SettingsChromeContext.Provider value={value}>
      {children}
    </SettingsChromeContext.Provider>
  );
}

export function useSettingsChrome() {
  return useContext(SettingsChromeContext);
}
