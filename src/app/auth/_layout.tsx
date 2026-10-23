import { Stack } from 'expo-router';
import { SignupProvider } from '@/context/signup-context';

export default function AuthLayout() {
  return <SignupProvider>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#ffffff' } }} />
  </SignupProvider>;
}
