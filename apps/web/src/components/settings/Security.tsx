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
import { useDispatch } from "react-redux";
import { setActiveSection } from "@/store/settingsSlice";

export default function Security() {
  const dispatch = useDispatch();

  return (
    <SettingsContentLayout>
      <HeaderForSettings />
      <div className="flex-1 overflow-y-auto pr-2 scrollbar-hide">
        <SettingsCard title="Додаткова безпека">
          <SettingsItemWithIcon
            icon={Lock}
            label="Двоетапна перевірка"
            onClick={() => dispatch(setActiveSection('profile'))}
          />
          <SettingsItemWithIcon
            icon={KeyRound}
            label="Ключ доступу"
            onClick={() => dispatch(setActiveSection('profile'))}
          />
          <SettingsItemWithIcon
            icon={BookKey}
            label="Код блокування"
            onClick={() => dispatch(setActiveSection('profile'))}
          />
          <SettingsItemWithIcon
            icon={Ban}
            label="Заблоковані користувачі"
            onClick={() => dispatch(setActiveSection('profile'))}
          />
        </SettingsCard>


      </div>
    </SettingsContentLayout>
  );
}
