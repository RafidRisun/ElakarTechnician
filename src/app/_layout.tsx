import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppProvider } from '@/context/app-context';
import { I18nProvider } from '@/context/i18n-context';

export default function RootLayout() {
  return (
    <I18nProvider>
      <AppProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: '#ffffff' },
            headerShown: false,
          }}
        />
      </AppProvider>
    </I18nProvider>
  );
}
