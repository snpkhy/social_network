import { Text, View } from 'react-native';
import { AuthLayout } from '../../components/AuthLayout';

// Каркас (M1): сама форма входу — M3a (apps/web/src/app/auth/login/page.tsx).
export default function LoginScreen() {
  return (
    <AuthLayout>
      <View className="bg-white/20 backdrop-blur-xl rounded-2xl shadow-2xl p-8 border border-white/30">
        <Text
          role="heading"
          className="text-3xl font-bold leading-[1.3] text-gray-900 mb-2"
        >
          Welcome back
        </Text>
        <Text className="text-base text-gray-600">
          Signing in here is coming soon.
        </Text>
      </View>
    </AuthLayout>
  );
}
