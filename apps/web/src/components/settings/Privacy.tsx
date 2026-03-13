'use client'

import HeaderForSettings from "@/components/settings/componentsForSettings/HeaderForSettings";
import SettingsCard from "@/components/settings/componentsForSettings/SettingsCard";
import ToggleItem from "@/components/settings/componentsForSettings/ToggleItem";
import SelectItem from "@/components/settings/componentsForSettings/SelectItem";

export default function Privacy() {
  return (
    <main className="flex-1 min-w-0 h-full backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl border border-white/20 p-5 md:p-8 overflow-hidden flex flex-col">
      <HeaderForSettings />

      <div className="flex-1 overflow-y-auto pr-2 scrollbar-hide">
        <SettingsCard title="Конфіденційність">
          <SelectItem
            label="Фото профілю"
            description="Хто може переглядати ваш аватар"
            options={[
              { value: 'all', label: 'Всі' },
              { value: 'contacts', label: 'Контакти' },
              { value: 'nobody', label: 'Ніхто' },
            ]}
            defaultValue="all"
          />
          <SelectItem
            label='Статус «В мережі»'
            description="Показувати, коли ви онлайн"
            options={[
              { value: 'all', label: 'Всі' },
              { value: 'contacts', label: 'Контакти' },
              { value: 'nobody', label: 'Ніхто' },
            ]}
            defaultValue="contacts"
          />
          <ToggleItem
            label="Час останнього відвідування"
            description="Показувати дату останньої активності"
            defaultValue={true}
          />
          <SelectItem
            label="Номер телефону"
            description="Хто може бачити ваш номер телефону"
            options={[
              { value: 'all', label: 'Всі' },
              { value: 'contacts', label: 'Контакти' },
              { value: 'nobody', label: 'Ніхто' },
            ]}
            defaultValue="nobody"
          />
        </SettingsCard>
      </div>
    </main>
  );
}
