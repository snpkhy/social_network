import '../../global.css';
import { Geist_400Regular, useFonts } from '@expo-google-fonts/geist';
import { GeistMono_400Regular } from '@expo-google-fonts/geist-mono';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Provider } from 'react-redux';
import { useRestoreSession } from '../auth/useRestoreSession';
import { makeStore } from '../store/store';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [store] = useState(makeStore);

  return (
    <Provider store={store}>
      <RootNavigator />
      <StatusBar style="dark" />
    </Provider>
  );
}

function RootNavigator() {
  const status = useRestoreSession();
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    GeistMono_400Regular,
  });
  const ready = status !== 'restoring' && (fontsLoaded || fontError !== null);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  // Поки сесія невідома, маршрутів немає: інакше захищений диплінк (/home)
  // встиг би перенаправити на вхід до того, як ми дізнаємося, що сесія є.
  // На телефонах цей фон закриває сплеш; на вебі сплешу немає.
  if (!ready) return <View className="flex-1 bg-purple-50" />;

  // Захист маршрутів — як apps/web/src/proxy.ts: без сесії /home недоступний,
  // з сесією недоступний /auth/*. Шляхи ті самі, що у вебі (W4: той самий origin).
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="(main)" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="auth" />
      </Stack.Protected>
    </Stack>
  );
}
