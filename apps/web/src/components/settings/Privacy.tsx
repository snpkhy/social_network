'use client'

import HeaderForSettings from "@/components/settings/componentsForSettings/HeaderForSettings";
import SettingsCard from "@/components/settings/componentsForSettings/SettingsCard";
import ToggleItem from "@/components/settings/componentsForSettings/ToggleItem";
import SelectItem from "@/components/settings/componentsForSettings/SelectItem";

export default function Privacy() {
  return (
    <main className="flex-1 min-w-0 min-h-0 h-full w-full backdrop-blur-2xl bg-white/30 rounded-2xl md:rounded-[2rem] shadow-2xl border border-white/20 p-4 sm:p-5 md:p-8 overflow-hidden flex flex-col [isolation:isolate]">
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
           <SelectItem
            label="Опис профілю"
            description="Хто може бачити ваш опис профілю"
            options={[
              { value: 'all', label: 'Всі' },
              { value: 'contacts', label: 'Контакти' },
              { value: 'nobody', label: 'Ніхто' },
            ]}
            defaultValue="all"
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
           <SelectItem
            label="Дата народження"
            description="Хто може бачити вашу дату народження"
            options={[
              { value: 'all', label: 'Всі' },
              { value: 'contacts', label: 'Контакти' },
              { value: 'nobody', label: 'Ніхто' },
            ]}
            defaultValue="all"
          />
          <ToggleItem
            label="Час останнього відвідування"
            description="Показувати дату останньої активності"
            defaultValue={true}
          />
        </SettingsCard>

        <SettingsCard title="Повідомлення">
            <SelectItem
            label="Голосові повідомлення"
            description="Хто може надсилати вам голосові повідомлення"
            options={[
              { value: 'all', label: 'Всі' },
              { value: 'contacts', label: 'Контакти' },
              { value: 'nobody', label: 'Ніхто' },
            ]}
            defaultValue="all"
          />
          <ToggleItem
            label="Підтвердження прочитання"
            description="Показувати, коли ви прочитали повідомлення"
            defaultValue={true}
          />
          <ToggleItem
            label="Статус набору"
            description="Показувати індикатор друкування"
            defaultValue={true}
          />
          <ToggleItem
            label="Пересилати мої повідомлення"
            description="Дозволити іншим пересилати ваші повідомлення"
            defaultValue={true}
          />
          <ToggleItem
            label="Архівувати невідомі чати"
            description="Автоматично приховувати чати від незнайомців"
            defaultValue={true}
          />
        </SettingsCard>

        <SettingsCard title="Групи та канали">
          <SelectItem
            label="Хто може додавати мене"
            description="Контроль запрошень у групи"
            options={[
              { value: 'all', label: 'Всі' },
              { value: 'contacts', label: 'Контакти' },
              { value: 'nobody', label: 'Ніхто' },
            ]}
            defaultValue="contacts"
          />
          <ToggleItem
            label="Затвердження нових учасників"
            description="Запитувати підтвердження перед додаванням"
            defaultValue={true}
          />
        </SettingsCard>

        <SettingsCard title="Дані та приватність">
          <SelectItem
            label="Автоматичне видалення повідомлень"
            description="Видаляти старі повідомлення через"
            options={[
              { value: 'never', label: 'Ніколи' },
              { value: '1week', label: '1 тиждень' },
              { value: '1month', label: '1 місяць' },
              { value: '3month', label: '3 місяці' },
              { value: '1year', label: '1 рік' },
            ]}
            defaultValue="never"
          />
            <ToggleItem
            label="Зберігати історію чатів"
            description="Зберігати повідомлення на сервері"
            defaultValue={true}
          />
         { /* Ету кнопку естественно даже к бекенду подключать не надо один хуй она только для вида ))))))*/ }
          <ToggleItem
            label="Аналітика використання"
            description="Допомагати покращувати додаток"
            defaultValue={true}
          />

        </SettingsCard>
      </div>
    </main>
  );
}
