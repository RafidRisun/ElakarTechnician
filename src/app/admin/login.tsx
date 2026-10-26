import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';
import tw from 'twrnc';
import { AppText, HeadingText } from '@/components/app-ui';
import { AdminLoginForm } from '@/components/admin/login-form';
import { AdminPage, AdminPanel } from '@/components/admin/ui';
import { useAdmin } from '@/context/admin-context';
import { useI18n } from '@/context/i18n-context';

export default function AdminLogin() {
  const { user } = useAdmin(); const { t } = useI18n(); const router = useRouter();
  if (user) return <Redirect href={user.mustChangePassword ? '/admin/password' : '/admin'} />;
  return <AdminPage><View style={[tw`gap-8 py-8`, { maxWidth: 520, width: '100%', alignSelf: 'center' }]}>
    <View style={tw`gap-4`}><AppText style={tw`text-sm tracking-wide text-slate-500`}>{t('brand')} / {t('adminAdmin')}</AppText>
      <HeadingText accessibilityRole="header" style={tw`text-3xl font-bold leading-10`}>{t('adminIntro')}</HeadingText>
      <AppText style={tw`text-base leading-7 text-slate-500`}>{t('adminIntroDetail')}</AppText></View>
    <AdminPanel title={t('adminLogin')} detail={t('adminLoginDetail')}>
      <AdminLoginForm onSuccess={next => router.replace(next.mustChangePassword ? '/admin/password' : '/admin')} />
    </AdminPanel>
  </View></AdminPage>;
}
