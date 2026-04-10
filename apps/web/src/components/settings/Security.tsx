'use client'

import HeaderForSettings from "@/components/settings/componentsForSettings/HeaderForSettings";
import SettingsContentLayout from "@/components/settings/componentsForSettings/SettingsContentLayout";
import SettingsCard from "@/components/settings/componentsForSettings/SettingsCard";
import SettingsItemWithIcon from "@/components/settings/componentsForSettings/SettingsItemWithIcon";
import SelectItem from "@/components/settings/componentsForSettings/SelectItem";
import ToggleItem from "@/components/settings/componentsForSettings/ToggleItem";
import {
  Lock,
  KeyRound,
  BookKey,
  Ban
} from "lucide-react";
import { setActiveSection } from "@/store/settingsSlice";
import { useDispatch } from "react-redux";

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

        <SettingsCard title="Повідомлення">
                    <SelectItem
                    label="Самознищення повідомлень"
                    description="Встановіть таймер для автоматичного видалення повідомлень після їх прочитання"
                    options={[
                      { value: 'never', label: 'Ніколи' },
                      { value: 'day', label: '1 день' },
                      { value: 'week', label: '1 тиждень' },
                      { value: 'month', label: '1 місяць' },
                      { value: 'year', label: '1 рік' },
                    ]}
                    defaultValue="never"
                  />
                  <ToggleItem
                    label="Пароль для відкриття чату"
                    description="Можливість встановити додатковий пароль на відриття вибраних чатів"
                    defaultValue={true}
                  />
                  <ToggleItem
                    label="."
                    description="."
                    defaultValue={true}
                  />
                  <ToggleItem
                    label="."
                    description="."
                    defaultValue={true}
                  />
                  <ToggleItem
                    label="."
                    description="."
                    defaultValue={true}
                  />
                </SettingsCard>

      </div>
    </SettingsContentLayout>
  );
}
