'use client'

import { useCallback, useState, useSyncExternalStore } from "react";
import { useSelector } from "react-redux";
import { RootState } from "@repo/client-core";
import Profile from "@/components/settings/Profile";
import Privacy from "@/components/settings/Privacy";
import GeneralSettings from "@/components/settings/GeneralSettings";
import Appearance from "@/components/settings/Appearance";
import Security from "@/components/settings/Security";
import Devices from "@/components/settings/Devices";
import Language from "@/components/settings/Language";
import SideBarSettings from "@/components/settings/SideBarSettings";
import { SettingsChromeProvider } from "@/components/settings/SettingsChromeContext";

function subscribeMd(cb: () => void) {
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getMdSnapshot() {
  return window.matchMedia("(min-width: 768px)").matches;
}

const SECTION_TITLES: Record<
  | "profile"
  | "privacy"
  | "general"
  | "appearance"
  | "security"
  | "devices"
  | "language",
  string
> = {
  profile: "Профіль",
  privacy: "Конфіденційність",
  general: "Загальні параметри",
  appearance: "Зовнішній вигляд",
  security: "Безпека",
  devices: "Пристрої",
  language: "Мова",
};

export default function SettingsPage() {
  const activeSection = useSelector((state: RootState) => state.settings.activeSection);
  const isMd = useSyncExternalStore(subscribeMd, getMdSnapshot, () => true);

  const [mobileShowMenuInternal, setMobileShowMenuInternal] = useState(true);
  const mobileShowMenu = isMd ? true : mobileShowMenuInternal;

  const handleMobilePickSection = useCallback(() => {
    if (!isMd) setMobileShowMenuInternal(false);
  }, [isMd]);

  const handleMobileBack = useCallback(() => {
    setMobileShowMenuInternal(true);
  }, []);

  const renderContent = () => {
    switch (activeSection) {
      case "profile":
        return <Profile />;
      case "privacy":
        return <Privacy />;
      case "general":
        return <GeneralSettings />;
      case "appearance":
        return <Appearance />;
      case "security":
        return <Security />;
      case "devices":
        return <Devices />;
      case "language":
        return <Language />;
      default:
        return <Profile />;
    }
  };

  const chromeValue =
    isMd || mobileShowMenu
      ? {}
      : {
          onMobileBack: handleMobileBack,
          mobileSectionTitle: SECTION_TITLES[activeSection],
        };

  return (
    <div className="min-h-[100dvh] h-[100dvh] bg-linear-to-br from-purple-200 via-pink-100 to-blue-200 overflow-hidden relative">
      <div className="absolute top-0 left-0 w-125 h-125 bg-violet-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob" />
      <div className="absolute top-0 right-0 w-125 h-125 bg-rose-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-2000" />
      <div className="absolute bottom-0 left-1/2 w-125 h-125 bg-fuchsia-400 rounded-full mix-blend-multiply filter blur-3xl opacity-60 animate-blob animation-delay-4000" />

      <div className="relative z-10 h-full min-h-0 flex flex-col">
        <div className="flex flex-1 min-h-0 flex-col md:flex-row p-4 md:p-6 gap-4 md:gap-6">
          <div
            className={
              mobileShowMenu
                ? "flex flex-1 md:flex-none min-h-0 h-full w-full md:w-80 lg:w-96 shrink-0"
                : "hidden md:flex md:flex-none min-h-0 h-full w-full md:w-80 lg:w-96 shrink-0"
            }
          >
            <SideBarSettings onItemSelect={handleMobilePickSection} />
          </div>

          <div
            className={
              mobileShowMenu
                ? "hidden md:flex md:flex-1 min-h-0 min-w-0 h-full flex-col"
                : "flex flex-1 min-h-0 min-w-0 h-full flex-col md:flex"
            }
          >
            <SettingsChromeProvider value={chromeValue}>
              {renderContent()}
            </SettingsChromeProvider>
          </div>
        </div>
      </div>
    </div>
  );
}
