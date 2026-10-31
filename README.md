# Social Network

Месенджер у стилі Telegram: реєстрація за номером телефону, особисті чати з наскрізним шифруванням (E2EE), фото та файли, голосові повідомлення та круглі відеонотатки, реакції, відповіді (swipe-to-reply), закріплені повідомлення, статус онлайн та аудіо/відеодзвінки через WebRTC. Зараз працює вебзастосунок на Next.js, триває розробка єдиного кросплатформного клієнта на Expo (iOS, Android, Web).

| Застосунок | Стек | Порт |
|------------|------|------|
| `apps/api` | NestJS 11, Prisma 7, PostgreSQL 16, Socket.IO | 8000 |
| `apps/web` | Next.js 16 (App Router), React 19, Redux Toolkit | 3000 |
| `apps/mobile` *(→ `apps/client` у PR #208)* | Expo 58, React Native 0.88 | Expo dev server |

Монорепозиторій на базі pnpm workspaces та [Nx](https://nx.dev). Спільний код розташований у `packages/` (DTO у `@repo/types`, спільна клієнтська логіка у `@repo/client-core`, конфігурації ESLint та TypeScript).

---

## Передумови

- **Node.js 22** (та сама версія, що в CI та Docker-образах) і **pnpm 12** (`npm install -g pnpm@12` або `brew install pnpm`); pnpm автоматично перемикається на точну версію, зафіксовану в `package.json` → `packageManager`.
- **Docker Desktop** (для PostgreSQL або для запуску всього стеку).
- **Для мобільного застосунку:** застосунок Expo Go на телефоні або симулятори Xcode / Android Studio (для задач із нативними модулями використовується dev build).

## Швидкий старт (Docker, рекомендовано)

Запускає PostgreSQL, API та вебзастосунок із гарячим перезавантаженням (hot reload). Локальний `.env` файл не потрібен.

```bash
docker compose -f docker-compose.dev.yml up
```

- **Web:** http://localhost:3000
- **API:** http://localhost:8000
- **PostgreSQL:** `localhost:5432`, користувач / пароль / БД: `social` / `social` / `social_network` (змінити порт хоста можна через `POSTGRES_HOST_PORT=5433`)

Міграції виконуються автоматично під час старту API. Після додавання або оновлення залежностей перезберіть образи: `docker compose -f docker-compose.dev.yml up --build`.

## Локальний запуск без Docker для застосунків

```bash
pnpm install

# 1. База даних (Docker лише для Postgres)
docker compose -f docker-compose.dev.yml up -d postgres

# 2. Змінні середовища API
cp apps/api/.env.example apps/api/.env

# 3. Генерація Prisma-клієнта + застосування міграцій
cd apps/api && pnpm exec prisma generate && pnpm exec prisma migrate deploy && cd ../..

# 4. Запуск API + web у режимі розробки (hot reload)
pnpm dev
```

Вебзастосунок читає `NEXT_PUBLIC_API_URL` (за замовчуванням `http://localhost:8000`).

### Створення акаунта локально

Відкрийте http://localhost:3000, зареєструйтеся з будь-яким валідним номером телефону та введіть **будь-які 6 цифр** на кроці підтвердження — реальна SMS-верифікація ще не підключена до вебфлоу (див. задачі `A3a` / `A3b`), тому ключі Twilio не потрібні. Використовуйте два браузери (або звичайне + приватне вікно), щоб протестувати чат між двома користувачами.

> Кожен браузер генерує власні ключі шифрування (доки не реалізовано PIN-бекап ключів у задачах `A6b` / `S5b` / `S8`). Повідомлення, надіслані до входу в новому браузері, не можуть бути розшифровані в ньому без відновлення з бекапу.

## Мобільний / кросплатформний клієнт (Expo)

```bash
pnpm mobile          # Expo dev server — відскануйте QR-код через Expo Go (після PR #208 також доступно як pnpm client)
pnpm mobile:ios      # Симулятор iOS
pnpm mobile:android  # Емулятор Android
```

Детальні правила портування фіч та архітектура описані в [`apps/mobile/CLAUDE.md`](apps/mobile/CLAUDE.md) та в повному плані [`docs/plans/mobile-app.md`](docs/plans/mobile-app.md).

## Продакшн-стек (Docker)

```bash
docker compose up --build
```

Збирає продакшн-образи (`docker/api.Dockerfile`, `docker/web.Dockerfile`). Для реального запуску обов'язково передайте справжні `JWT_SECRET`, `JWT_REFRESH_SECRET` та облікові дані Twilio через змінні середовища.

---

## 🗺️ План розробки єдиного клієнта (iOS, Android, Web) та трекер прогресу

Повний архітектурний документ та контракти API зафіксовані у [`docs/plans/mobile-app.md`](docs/plans/mobile-app.md).

### Головні архітектурні рішення плану
1. **Єдиний застосунок Expo (`apps/client`):** один код на Expo SDK 58 / React Native 0.88 для **iOS, Android та Web**, який після проходження контрольної точки якості (Фаза 6) замінить поточний Next.js фронтенд (`apps/web`). Підтримує адаптивні лейаути: мобільний стек (`< 768px`) та двопанельний десктоп із сайдбаром (`≥ 768px`).
2. **Спільне ядро `@repo/client-core`:** бізнес-логіка, Redux-слайси, API-клієнт, сокети, WebRTC-сигналінг та E2EE-криптографія виносяться в чистий TypeScript-пакет без залежностей від DOM чи React Native.
3. **Один E2EE-ключ на користувача + PIN-зашифрований бекап (§4.6):** приватний ключ `RSA-OAEP-3072` шифрується на клієнті ключем із 6-значного PIN-коду (`PBKDF2-HMAC-SHA256`, 600 000 ітерацій + `HKDF` + `AES-GCM-256`). Сервер зберігає лише зашифрований блоб і видає його виключно після підтвердження володіння PIN-кодом через одноразовий `challenge` (`HMAC-SHA256`), обмежуючи перебір до **5 невдалих спроб** перед видаленням бекапу.
4. **4 рівні глибини рев'ю PR (PR Review Tiering Policy):**
   - 🔴 **Tier 1 — Критичний (E2EE, криптографія, Auth/JWT, сесії, права доступу):** обов'язковий `project-security-review` + `code-review-and-quality` + тест-вектори + ручне рев'ю.
   - 🟠 **Tier 2 — Контракти та інфраструктура (Prisma, міграції, нові ендпоінти, сокети, WebRTC):** `code-review-and-quality` + перевірка backward compatibility + E2E тести API.
   - 🟡 **Tier 3 — Клієнтські фічі та UI (`@repo/client-core`, екрани Expo, хуки):** автоперевірки CI + smoke-тест на цільових платформах (375px та 1280px).
   - 🟢 **Tier 4 — Механічні зміни та документація (ренейми, конфіги, `CLAUDE.md`):** зелений CI, швидке злиття без блокування.

### Загальний прогрес за фазами

| Фаза | Назва етапу | Задачі | Статус |
|------|-------------|--------|--------|
| **Фаза 0** | Рішення, технічні спайки та акаунти | `P1`–`P6` | 🟡 В роботі (2/6 готово) |
| **Фаза 1** | Підготовка API та бази даних | `A0`–`A9` | 🟡 В роботі (3/13 на фінальному PR рев'ю) |
| **Фаза 2** | Спільний пакет `@repo/client-core` та E2EE бекап у вебі | `S1`–`S9` | ⚪ Очікує |
| **Фаза 3** | MVP застосунку: базові екрани та текстові чати | `M0`–`M6`, `C1` | 🟡 В роботі (1/9 на фінальному PR рев'ю) |
| **Фаза 4** | Медіа в чатах (голос, відеокружечки, фото, файли) | `M7`–`M9` | ⚪ Очікує |
| **Фаза 5** | Push-сповіщення та аудіо/відеодзвінки WebRTC | `M10`–`M12` | ⚪ Очікує |
| **Фаза 6** | Перемикання продакшн-вебу з Next.js на Expo Web | `W1`–`W5` | ⚪ Очікує |
| **Фаза 7** | Реліз у App Store / Google Play та документація | `R1`–`R2`, `D1`–`D2` | ⚪ Очікує |

---

### Детальний чекліст виконання плану

*(Відмічаємо `[x]` по мірі злиття відповідних PR у `main`)*

#### Фаза 0 — Рішення, спайки, акаунти
- [x] **План та контракти (§4):** Узгоджено архітектуру єдиного клієнта, контракти API/сокетів, схему PIN-бекапу ключів та 4 рівні рев'ю *(PR #206 влито в `main`)*.
- [x] **P1:** Прийнято рішення Q1 — один ключ ідентичності на користувача + PIN-зашифрований бекап на сервері (§4.6).
- [x] **P2:** Прийнято рішення Q2 — єдиний застосунок Expo для iOS, Android та Web з адаптивним мобільним (`< 768px`) і десктопним (`≥ 768px`) лейаутами.
- [ ] **P3** `[незалежна]`: Спайк WebCrypto у React Native (`react-native-quick-crypto`: сумісність `RSA-OAEP-3072`, `AES-GCM-256`, `PBKDF2` 600k ітерацій ≤ 1 с на реальному пристрої, `HKDF`, `HMAC`).
- [ ] **P4** `[незалежна]`: Спайк NativeWind на Expo 58 (Tailwind v4 vs v3.4, перевірка `expo export -p web`, порівняння скріншотів чату на 375px та 1280px).
- [ ] **P5**: Спайк нативного сховища ключів (256-бітний AES ключ у `expo-secure-store` + зашифрований приватний JWK у `expo-file-system`, оскільки iOS Keychain/SecureStore має ліміт ~2 КБ).
- [ ] **P6** `[незалежна]`: Реєстрація акаунтів розробника (Expo EAS, Apple Developer Program, Google Play Console, Firebase FCM + APNs ключ).

#### Фаза 1 — Підготовка API та бази даних (`apps/api`)
- [ ] **A0** `[незалежна]` *(⏳ PR #207 відкрито, рев'ю пройдено, CI зелений — готово до злиття)*: Регенерація закоміченого Prisma-клієнта під `7.10.1` (`PinnedMessage` unique constraint), оновлення правил комітів і `lint-staged`.
- [ ] **A1** `[незалежна]` *(⏳ PR #210 відкрито, рев'ю Tier 1 пройдено, CI зелений — готово до злиття)*: Повернення `{ accessToken, refreshToken, accessTokenExpiresAt }` у тілі відповіді без встановлення cookies для нативних клієнтів (`X-Client: mobile`), підтримка `refreshToken` у тілі `POST /auth/refresh`, пріоритет явного Bearer-токена над cookie у `JwtStrategy` та `SocketAuthService`.
- [ ] **A2** *(залежить від A1)*: Серверні сесії (`Session`) з ротацією токенів та відкликанням (`GET /auth/sessions`, `DELETE /auth/sessions/:id`) + обов'язковий окремий `JWT_REFRESH_SECRET` і перевірка `typ: 'access' | 'refresh'`.
- [ ] **A3a** `[незалежна]`: SMS-верифікація на боці API — видача короткоживучого JWT-токена верифікації (`purpose: 'phone-verified'`, `phone`, `jti`) у `POST /phone-verification/confirm`, `DevPhoneVerificationService` для dev/CI (`PHONE_VERIFICATION_PROVIDER=dev|twilio`).
- [ ] **A3b** *(залежить від A3a)*: Обов'язковий `verificationToken` у `POST /auth/register` (одноразове погашення `jti` в таблиці `ConsumedVerificationToken` всередині транзакції створення юзера) + підключення на поточному вебі та в E2E тестах.
- [ ] **A4a** `[незалежна]`: Курсорна пагінація історії повідомлень за композитним курсором `(createdAt, id)` (`limit`, `before`, `after`, `hasMoreBefore`, `hasMoreAfter`) + довантаження старих сторінок при скролі вгору на вебі.
- [ ] **A4b** *(залежить від A4a)*: Параметр `around=<messageId>` у `GET /chats/:chatId/messages` для переходу до закріплених повідомлень і цитат поза межами завантажених сторінок.
- [ ] **A5** *(залежить від A2)*: Прив'язка push-токенів до сесій (`PUT/DELETE /users/me/push-token`) + відправка сповіщень через `expo-server-sdk` при `newMessage` та `call:incoming`.
- [ ] **A6a** `[незалежна]`: Ендпоінт `GET /chats/:chatId/key-envelopes`, nullable `recipientKeyFingerprint` у `ChatKeyEnvelope`, прапорець `rekeyRequired` у `Chat`, блокування небезпечної відправки (`409 chat_rekey_required` для тексту/голосу/відео та сокет-подія `messageSendFailed`).
- [ ] **A6b** *(залежить від A3a, A6a)*: Серверна частина PIN-бекапу ключів (`UserKeyBackup`, `KeyBackupChallenge`, ендпоінти `/users/me/key-backup`, `/challenge`, `/retrieve`, `/reset`, версіонований `KEY_BACKUP_SECRET_V1`).
- [ ] **A6c** *(залежить від A6b та виходу S8b у продакшн)*: Заборона перезапису вже встановленого публічного ключа в `PUT /users/me/encryption-key` (`409 encryption_key_already_set` — ротація лише через `/key-backup/reset`).
- [ ] **A7** `[незалежна]`: TURN-сервер (`coturn` у Docker Compose) та генерація тимчасових TURN-облікових даних для WebRTC дзвінків через NAT/мобільні мережі.
- [ ] **A8** `[незалежна]`: Перенесення визначення країни за IP із Next.js Route Handler у API (`GET /location/country`).
- [ ] **A9** `[незалежна]` *(⏳ PR #209 відкрито, рев'ю Tier 2 пройдено, CI зелений — готово до злиття)*: Збереження відносних шляхів завантажень (`/uploads/...`) замість `http://localhost:8000/uploads/...` у всіх 4 storage-сервісах, SQL дата-міграція та хелпер `resolveUploadUrl` на вебі.

#### Фаза 2 — Спільний пакет `@repo/client-core` та бекап ключів у вебі
- [ ] **S1** `[незалежна]`: Створення пакета `packages/client-core` (`@repo/client-core`: `package.json` з `exports`, `tsconfig.json`, ESLint з забороною імпортів `next/*` і `react-native`, Vitest).
- [ ] **S2** *(залежить від S1, A9)*: Перенесення типів `types/chat.ts` та чистих утиліт (`resolveUploadUrl`, форматування часу, прев'ю повідомлень) у `@repo/client-core`.
- [ ] **S3** *(в одному PR із S2)*: Перенесення Redux-слайсів (`authSlice`, `chatSlice`, `callSlice`, `uiSlice`) та фабрики `createAppStore()` у `@repo/client-core`.
- [ ] **S4** *(залежить від S1)*: Фабрика API-клієнта `createApiClient({ baseUrl, authTransport, fileUploadAdapter })` із підтримкою як cookies (веб), так і Bearer-токенів з чергою оновлення (native).
- [ ] **S5a** *(залежить від P3, P5, S1)*: Перенесення ядра E2EE (`e2ee.ts`, `audioCrypto.ts`) у `@repo/client-core` за інжектовані інтерфейси `KeyStorage` та `CryptoProvider` зі збереженням 100% сумісності форматів шифротексту.
- [ ] **S5b** *(залежить від S5a)*: Криптографія та клієнтські флоу PIN-бекапу ключів (§4.6: `PBKDF2`, `HKDF`, пакування `v: 1`, `HMAC` відповідь на challenge, розпакування при відновленні, перезагортання ключів чатів при скиданні) + спільні тест-вектори.
- [ ] **S6** *(залежить від A6a, S3, S4, S5a)*: Винесення логіки списку чатів, статусів присутності (presence) та синхронізації конвертів ключів із `apps/web/src/app/home/page.tsx` у спільні хуки (`useChatList`, `usePresence`, `useKeyEnvelopeSync`).
- [ ] **S7** *(залежить від S3, S4)*: Винесення стейт-машини сигналінгу дзвінків (`idle → outgoing → incoming → connecting → active → ended`) із `CallProvider.tsx` у `@repo/client-core` за інтерфейс `MediaEngine`.
- [ ] **S8a** *(залежить від A3b, A6b, S5b)*: Екрани створення та зміни PIN-коду бекапу ключів у поточному Next.js вебі (флоу 1 — реєстрація, флоу 3 — існуючий користувач із ключем у браузері, флоу 4 — зміна PIN у налаштуваннях).
- [ ] **S8b** *(залежить від S8a)*: Екрани відновлення ключів за PIN-кодом на новому пристрої та скидання ключів через SMS у поточному Next.js вебі (флоу 2 та флоу 5) — після релізу розблоковує `A6c`.
- [ ] **S9** `[незалежна]`: Перехід запису голосових та відеоповідомлень на вебі на пріоритетний формат MP4/AAC (`audio/mp4`, `video/mp4` з fallback на `webm`), щоб записи з браузера відтворювалися на iOS.

#### Фаза 3 — MVP застосунку (`apps/client`): Базові екрани та текстові чати
- [ ] **M0** `[незалежна]` *(⏳ PR #208 відкрито, рев'ю пройдено, CI зелений — готово до злиття)*: Перейменування `apps/mobile` у `apps/client` по всьому монорепозиторію, скриптах, Docker та CI.
- [ ] **M1 + C1** *(залежить від P4, S3, S4, M0)*: Каркас застосунку (`expo-router`, тема NativeWind зі шрифтом Geist та кольорами дизайн-системи, іконки `lucide-react-native`, Redux provider, auth guard, веб-доступність `role="button"` + перевірка `expo export -p web` у CI).
- [ ] **M2** *(залежить від P6, M1)*: Конфігурація EAS та dev build (`app.json`, `eas.json`, іконки, сплеш-скрін, bundle IDs для iOS та Android).
- [ ] **M3a** *(залежить від A1, A2, A3b, A8, M1)*: Екрани авторизації (телефон із вибором країни → SMS-код → пароль → заповнення профілю) зі збереженням токенів у `expo-secure-store` на телефонах та cookies у вебі.
- [ ] **M3b** *(залежить від A6b, S5b, M3a)*: Екрани PIN-коду в `apps/client` (створення 6-значного PIN після реєстрації, відновлення ключів на новому пристрої, відображення залишку спроб, скидання через SMS).
- [ ] **M4** *(залежить від S6, M3b)*: Головний адаптивний лейаут і список чатів (двопанельний режим від `md` ≥ 768px, стекова навігація на мобільних, пошук користувачів, індикатори онлайн, лічильники непрочитаних, прев'ю останнього повідомлення).
- [ ] **M5a** *(залежить від A4a, S5a, M4)*: Екран чату — розшифрування та відображення текстових повідомлень (`FlashList`), курсорна історія з довантаженням, оптимістична відправка, індикатор набору тексту (`typing`), статуси прочитання (`✓` / `✓✓`), автопідстановка нових ключів при `rekeyRequired`.
- [ ] **M5b** *(залежить від A4b, M5a)*: Дії з повідомленнями — відповіді (свайп для відповіді у `.native.tsx` через Reanimated + Gesture Handler, кнопка/меню у `.web.tsx`), редагування, видалення, реакції емодзі, закріплення з переходом через `?around=<messageId>`.
- [ ] **M6** *(залежить від S8a, S8b, M3b)*: Екрани налаштувань (редагування профілю та імені користувача, перегляд fingerprint ключа, зміна PIN-коду, скидання ключів шифрування, вихід з акаунта та керування активними сесіями).

#### Фаза 4 — Медіа в чатах
- [ ] **M7** *(залежить від S5a, S9, M5a)*: Голосові повідомлення — запис (`expo-audio` в `m4a` на телефонах / `MediaRecorder` у вебі), шифрування перед завантаженням, відображення звукової хвилі, розшифрування в пам'яті та програвання.
- [ ] **M8** *(залежить від S5a, S9, M5a)*: Круглі відеоповідомлення (відеонотатки) — запис із круглою маскою (`expo-camera` на телефонах / `getUserMedia` у вебі), шифрування, кругле прев'ю в чаті з розгортанням по кліку (`expo-video` / `<video>`).
- [ ] **M9** *(залежить від A9, M5a, M6)*: Фото, файли та аватари — вибір із галереї/камери (`expo-image-picker`) та файлової системи (`expo-document-picker`), прев'ю зображень із лайтбоксом, картки файлів із завантаженням, оновлення аватарки в налаштуваннях.

#### Фаза 5 — Push-сповіщення та дзвінки
- [ ] **M10** *(залежить від P6, A5, M4)*: Push-сповіщення на телефонах (`expo-notifications`, запит дозволу після входу, реєстрація токена на сервері, відкриття потрібного чату по кліку на сповіщення, приховування сповіщень для вже відкритого чату).
- [ ] **M11a** *(залежить від A7, S7, M2, M4)*: Аудіодзвінки у відкритому застосунку (`MediaEngine` на базі `react-native-webrtc` у `.native.ts` та браузерного `RTCPeerConnection` у `.web.ts`, повноекранний інтерфейс виклику, вимкнення мікрофона, перемикання динаміка, історія дзвінків у чаті).
- [ ] **M11b** *(залежить від M11a)*: Відеодзвінки у відкритому застосунку (прев'ю власної камери, перемикання фронтальної/основної камери, згортання у плаваючу міні-картку під час навігації).
- [ ] **M12a / M12b** *(відкладено на v2 після основного релізу)*: Вхідні дзвінки у фоні та на заблокованому екрані через системний екран виклику (`CallKit` + PushKit VoIP на iOS, `ConnectionService` на Android).

#### Фаза 6 — Перемикання продакшн-вебу з Next.js на Expo Web
- [ ] **W1** *(залежить від M5b, M6, M9)*: Веб-специфічна поліровка десктопного UX (клавіатурні скорочення `Esc`, `Enter`, `Shift+Enter`, контекстне меню за правим кліком, drag-and-drop файлів у вікно чату, бейдж непрочитаних у заголовку вкладки, коректна робота кнопок «Назад/Вперед» браузера).
- [ ] **W2** *(залежить від W1, M7, M8, M11b)*: Деплой `expo export -p web` на staging-середовище та повне проходження Playwright E2E тестів проти нього.
- [ ] **W3** *(залежить від W2)*: Порівняння пліч-о-пліч із поточним Next.js вебом на ширинах `375px`, `768px`, `1024px` та `1440px` (паритет функцій, час завантаження, LCP) → **контрольна точка прийняття рішення (decision gate)**.
- [ ] **W4** *(залежить від схвалення W3)*: Перемикання продакшн-вебу на `apps/client` на **тому самому origin** (щоб існуючі ключі в `localStorage` продовжили працювати без повторного входу), редіректи старих маршрутів, оновлення `docker/web.Dockerfile` та CI.
- [ ] **W5** *(через 2 тижні після W4)*: Остаточне видалення `apps/web` після двох тижнів стабільної роботи Expo Web у продакшні.

#### Фаза 7 — Реліз у стори та Документація
- [ ] **R1** *(залежить від P6, M11b)*: Оформлення сторінок у App Store та Google Play, політика конфіденційності, скріншоти, декларація використання шифрування та дозволів (камера, мікрофон, контакти).
- [ ] **R2** *(залежить від R1)*: Збірка продакшн-білдів через EAS Build та публікація у TestFlight і Google Play Internal Testing (`eas submit`).
- [ ] **D1** `[незалежна]`: Заміна згенерованого `design-system/socialnetwork/MASTER.md` реальними дизайн-токенами поточного інтерфейсу.
- [ ] **D2** *(постійно з кожним PR)*: Підтримка актуальності всіх `CLAUDE.md` / `AGENTS.md` файлів у монорепозиторії.

---

## Скрипти (з кореня репозиторію)

| Команда | Що робить |
|---------|-----------|
| `pnpm dev` | Запуск API + web у режимі спостереження (watch mode) |
| `pnpm build` | Збірка всіх застосунків |
| `pnpm lint` | Перевірка ESLint у всіх пакетах (лише звіт; автовиправлення в API: `pnpm --filter api-nest lint:fix`) |
| `pnpm check-types` | Перевірка типів TypeScript |
| `pnpm test` | Юніт-тести (Jest в API, Vitest у web) |
| `pnpm format` | Форматування коду через Prettier |
| `pnpm nx affected -t lint check-types test --base=origin/main` | Перевірка лише тих проєктів, які змінилися відносно `main` (та їхніх залежних пакетів) |
| `pnpm nx graph` | Інтерактивний граф залежностей проєктів у браузері |

### Тестування

```bash
pnpm test                                   # Юніт-тести
pnpm --filter api-nest test:e2e             # E2E тести API (потребує запущеного Postgres + apps/api/.env)
pnpm exec playwright install                # Встановлення браузерів Playwright (один раз)
pnpm exec playwright test                   # E2E тести вебу — сам запускає web dev-сервер; API має бути запущеним
```

### Перевірки безпеки (Security CI)

У CI на кожному PR та щотижня запускається окремий воркфлоу **Security**: `gitleaks` (пошук секретів), `pnpm audit` через `audit-ci` (вразливі залежності), `Semgrep` (аналіз паттернів коду), `hadolint` (Dockerfiles), `actionlint` + `zizmor` (GitHub Actions workflows). Ви можете запустити ці перевірки локально:

```bash
gitleaks git --config .gitleaks.toml .                  # brew install gitleaks
pnpm dlx audit-ci@7.1.0 --config audit-ci.jsonc         # перевірка вразливостей за правилами CI
```

Деталі та пороги спрацювання описані в [`CLAUDE.md` → Security checks in CI](CLAUDE.md#security-checks-in-ci).

### Робота з базою даних (Prisma)

```bash
cd apps/api
pnpm exec prisma migrate dev --name <опис_зміни>        # після редагування prisma/schema.prisma
pnpm exec prisma studio                                 # перегляд та редагування даних у браузері
```

---

## Структура проєкту

```text
apps/
  api/            NestJS API — модулі: auth, users, chats, messages, realtime, calls, media/voice/video uploads
  web/            Next.js застосунок — app/, components/, hooks/, lib/ (API клієнт, E2EE), store/ (Redux)
  mobile/         Expo застосунок (перейменовується в apps/client у задачі M0)
packages/         @repo/types, @repo/ui, eslint-config, typescript-config (та @repo/client-core у Фазі 2)
tests/            Playwright E2E тести
docker/           Dockerfiles для API та Web
docs/plans/       Архітектурні плани для багатоетапних задач (mobile-app.md)
design-system/    Правила дизайну (MASTER.md + перевизначення для сторінок)
```

Кожен застосунок і більшість модулів мають власний файл `CLAUDE.md` (і симлінк `AGENTS.md` поруч), де описано їхню архітектуру та правила — почніть ознайомлення з кореневого [`CLAUDE.md`](CLAUDE.md). Ці файли оновлюються синхронно з кожним PR.

---

## Правила розробки та контриб'ютингу

- **Гілки:** `<type>/<short-description>` англійською, наприклад `feat/message-pinning`, `fix/voice-record-race`.
- **Коміти:** [Conventional Commits](https://www.conventionalcommits.org/) англійською мовою (заголовок ≤ 72 символи) — `feat(chat): add message pinning`, `fix(auth): reject expired refresh tokens`. Повні правила: [`.claude/skills/commit/SKILL.md`](.claude/skills/commit/SKILL.md).
- **Pull Requests:** англійський заголовок у форматі Conventional Commits, опис за шаблоном репозиторію з конкретними кроками **How to test** (та рядком `Plan: mobile-app <ID>` для задач із плану). CodeRabbit автоматично рев'ювить кожен не-чернетковий PR; CI паралельно запускає перевірку конвенцій PR, лінтер, перевірку типів, юніт-тести, перевірку міграцій Prisma, E2E тести API та Playwright — на PR запускаються лише ті джоби, яких стосуються змінені файли (додайте лейбл `ci: full`, щоб примусово запустити всі перевірки).
- **Документація:** оновлюйте найближчий `CLAUDE.md` щоразу, коли змінюєте флоу, модуль, маршрут, сокет-подію або модель БД, та відмічайте виконані пункти плану в `docs/plans/mobile-app.md` і цьому `README.md`.
- **Git-хуки (Husky)** (встановлюються автоматично через `pnpm install`):
  - `pre-commit` запускає `lint-staged` та перевіряє індексовані файли на секрети через `gitleaks` (`brew install gitleaks`);
  - `commit-msg` перевіряє формат коміту через `commitlint`;
  - `pre-push` запускає `lint`, `check-types` та юніт-тести для змінених воркспейсів і перевіряє синхронізацію симлінків агентів (`scripts/sync-agent-context.sh --check`).

---

## Робота з AI-агентами

Репозиторій містить єдину спільну конфігурацію для **Claude Code**, **Codex**, **Antigravity** та **Cursor**:

- **Контекст:** файли `CLAUDE.md` із симлінками `AGENTS.md` поруч у кожній папці, щоб усі агенти читали однакові правила.
- **Скіли (Skills)** у `.claude/skills/` (та симлінки в `.agents/skills/`): `commit`, `create-pr`, `write-pr-description`, `code-review-and-quality`, `project-security-review`, `vercel-react-best-practices`, `vercel-composition-patterns`, `vercel-react-native-skills`, `nestjs-best-practices`. Дизайнерські та брендингові скіли живуть у `.agents/skills/`.
- **Воркфлоу:** під час написання коду агент застосовує відповідний скіл найкращих практик, проводить аудит безпеки (`project-security-review`) при змінах в авторизації/завантаженнях/сокетах/криптографії, оновлює `CLAUDE.md` у тому ж коміті, запускає `code-review-and-quality` перед відкриттям PR та створює чернетки PR англійською мовою. Повний процес описаний у [`CLAUDE.md` → AI development workflow](CLAUDE.md#ai-development-workflow).

| Агент | Додаткове налаштування |
|-------|------------------------|
| **Claude Code** | Нічого додаткового — прийміть запити на плагіни Expo та Nx при відкритті репозиторію. Команди: `/commit`, `/create-pr`, `/code-review-and-quality`, `/project-security-review <path>` |
| **Codex** | `codex plugin add expo@openai-curated` для скілів Expo; скіли Nx та MCP вже налаштовані в репозиторії (`.codex/`, `.agents/skills/nx-*`) |
| **Antigravity / Cursor** | `npx skills add expo/skills --skill '*' -g` для скілів Expo. Тримайте спільні правила в `AGENTS.md`, а `GEMINI.md` використовуйте лише як вказівник на `AGENTS.md` |

На Windows перед клонуванням увімкніть підтримку симлінків: `git config --global core.symlinks true` (потребує режиму розробника — Developer Mode). Після додавання нового `CLAUDE.md` або скіла запустіть `scripts/sync-agent-context.sh`.
