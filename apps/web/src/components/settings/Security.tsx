'use client'

import HeaderForSettings from "@/components/settings/componentsForSettings/HeaderForSettings";
import SettingsContentLayout from "@/components/settings/componentsForSettings/SettingsContentLayout";
import SettingsCard from "@/components/settings/componentsForSettings/SettingsCard";
import SettingsItemWithIcon from "@/components/settings/componentsForSettings/SettingsItemWithIcon";
import {
  Lock,
  KeyRound,
  BookKey,
  Ban
} from "lucide-react";
import { setActiveSection } from "@/store/settingsSlice";
import { store } from "@/store/store";

export default function Security() {
  return (
    <SettingsContentLayout>
      <HeaderForSettings />
      <div className="flex-1 overflow-y-auto pr-2 scrollbar-hide">
        <SettingsCard title="Додаткова безпека">
          <SettingsItemWithIcon
            icon={Lock}
            label="Двоетапна перевірка"
            onClick={() => store.dispatch(setActiveSection('profile'))}
          />
          <SettingsItemWithIcon
            icon={KeyRound}
            label="Ключ доступу"
            onClick={() => store.dispatch(setActiveSection('profile'))}
          />
          <SettingsItemWithIcon
            icon={BookKey}
            label="Код блокування"
            onClick={() => store.dispatch(setActiveSection('profile'))}
          />
          <SettingsItemWithIcon
            icon={Ban}
            label="Заблоковані користувачі"
            onClick={() => store.dispatch(setActiveSection('profile'))}
          />
        </SettingsCard>


      </div>
    </SettingsContentLayout>
  );
}
