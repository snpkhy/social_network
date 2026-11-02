import LogOut from 'lucide-react-native/icons/log-out';
import MessageCircleMore from 'lucide-react-native/icons/message-circle-more';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { endSession } from '../../auth/session';
import { MainBackground } from '../../components/MainBackground';
import { signedOut } from '../../store/sessionSlice';
import { useAppDispatch } from '../../store/store';
import { createIcon } from '../../ui/Icon';

const LogOutIcon = createIcon(LogOut);
const MessageIcon = createIcon(MessageCircleMore);

// Каркас головного екрана (apps/web/src/app/(main)/home/page.tsx): обидві
// розкладки вже тут — до md сайдбар на всю ширину, з md сайдбар + порожній стан.
// Список чатів — M4, чат — M5a.
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();

  // Телефон: токени стерто — вихід відбувся. Веб: лише після відповіді API
  // (інакше httpOnly-cookie лишаться і перезавантаження поверне сесію).
  // Повідомлення про помилку — разом з тостами (M3a).
  const logOut = () => {
    endSession()
      .then(() => dispatch(signedOut()))
      .catch((error: unknown) => console.warn('Logout failed', error));
  };

  return (
    <View className="flex-1 overflow-hidden relative">
      <MainBackground />

      {/* web: `flex h-screen` — у RN `flex` не робить рядок, потрібен flex-row */}
      <View
        className="flex-1 flex-row p-4 md:p-6 gap-4 md:gap-6 relative z-10"
        style={{
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 16,
        }}
      >
        <View className="w-full md:w-80 lg:w-96 backdrop-blur-2xl bg-white/30 border border-white/20 shadow-2xl rounded-4xl">
          <View className="flex-row items-center justify-between p-4 md:p-6">
            <Text role="heading" className="text-2xl font-bold text-gray-800">
              Повідомлення
            </Text>
            <Pressable
              role="button"
              aria-label="Вийти"
              onPress={logOut}
              className="p-2 rounded-lg hover:bg-violet-100/50 active:bg-violet-100/50"
            >
              <LogOutIcon className="text-violet-500" size={18} />
            </Pressable>
          </View>
          <View className="flex-1 items-center justify-center p-6">
            <Text className="text-center text-sm text-gray-500">
              Тут з’являться ваші чати
            </Text>
          </View>
        </View>

        <View className="hidden md:flex flex-1 min-h-0 min-w-0 backdrop-blur-2xl bg-white/30 rounded-4xl shadow-2xl items-center justify-center border border-white/20">
          <View className="items-center max-w-md px-6">
            <View className="w-24 h-24 mb-6 rounded-3xl items-center justify-center bg-violet-400/20 border border-white/30">
              <MessageIcon className="text-violet-500" size={48} />
            </View>
            <Text
              role="heading"
              className="text-center text-xl font-semibold text-gray-800 mb-2"
            >
              Оберіть чат
            </Text>
            <Text className="text-center text-base text-gray-600">
              Виберіть розмову зі списку для початку спілкування
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}
