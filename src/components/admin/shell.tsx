import { Redirect, Slot, usePathname, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import tw from 'twrnc';
import { AppText, colors, HeadingText } from '@/components/app-ui';
import { useAdmin } from '@/context/admin-context';
import { useI18n } from '@/context/i18n-context';
import { AdminButton, AdminError, AdminLoading } from './ui';

export function AdminShell() {
  const { t, language, toggleLanguage } = useI18n();
  const { user, loading, error, reloadSession, logout, navigate } = useAdmin();
  const pathname = usePathname(); const router = useRouter(); const { width } = useWindowDimensions();
  const [logoutError, setLogoutError] = useState<unknown>(null); const [busy, setBusy] = useState(false); const lock = useRef(false);
  const signOut = () => navigate(() => { void (async () => {
    if (lock.current) return; lock.current = true; setBusy(true); setLogoutError(null);
    try { await logout(); router.replace('/admin/login'); } catch (e) { setLogoutError(e); } finally { lock.current = false; setBusy(false); }
  })(); });
  if (Platform.OS !== 'web') return <View style={tw`flex-1 bg-white p-8 justify-center gap-5`}>
    <HeadingText style={tw`text-2xl font-bold`}>{t('adminBrowserTitle')}</HeadingText><AppText style={tw`text-base leading-8`}>{t('adminBrowserDetail')}</AppText>
    <AdminButton label={language === 'bn' ? 'English' : 'বাংলা'} onPress={toggleLanguage} secondary />
  </View>;
  if (loading) return <AdminLoading />;
  if (error) return <View style={tw`p-8`}><AdminError error={error} retry={() => void reloadSession()} /></View>;
  if (!user && pathname !== '/admin/login') return <Redirect href="/admin/login" />;
  if (user?.mustChangePassword && pathname !== '/admin/password') return <Redirect href="/admin/password" />;
  const wide = width >= 1000;
  const navigation = <View style={wide ? tw`gap-3` : tw`flex-row flex-wrap gap-2`}>
    <AdminButton label={t('adminCourses')} secondary={pathname !== '/admin'} disabled={user?.mustChangePassword || busy}
      onPress={() => navigate(() => router.push('/admin'))} />
    <AdminButton label={t('adminAccount')} secondary={pathname !== '/admin/password'} disabled={busy}
      onPress={() => navigate(() => router.push('/admin/password'))} />
  </View>;
  return <View style={[tw`flex-1 flex-row`, { backgroundColor: '#F7F9FC' }]}>
    {user && wide ? <View style={[tw`border-r border-slate-200 bg-white px-5 py-8 gap-9`, { width: 244 }]}>
      <View style={tw`gap-2`}><HeadingText style={tw`text-2xl font-bold`}>{t('brand')}</HeadingText><AppText style={tw`text-sm text-slate-500`}>{t('adminStudio')}</AppText></View>
      {navigation}<View style={tw`flex-1`} /><View style={[tw`border-l-2 pl-3`, { borderLeftColor: colors.urmi }]}><AppText style={tw`text-sm text-slate-500 leading-6`}>{t('adminCatalogueDetail')}</AppText></View>
    </View> : null}
    <View style={[tw`flex-1`, { minWidth: 0 }]}>
      <View style={tw`bg-white border-b border-slate-200 px-5 py-4 gap-4`}>
        <View style={tw`flex-row items-center justify-between flex-wrap gap-3`}>
          <HeadingText style={tw`text-lg font-bold`}>{t('adminStudio')}</HeadingText>
          <View style={tw`flex-row items-center flex-wrap gap-3`}>
            {user ? <AppText style={tw`text-sm text-slate-500`}>{user.username}</AppText> : null}
            <AdminButton label={language === 'bn' ? 'English' : 'বাংলা'} secondary small onPress={toggleLanguage} testID="admin-language" />
            {user ? <AdminButton label={t('adminSignOut')} secondary small disabled={busy} onPress={signOut} /> : null}
          </View>
        </View>{user && !wide ? navigation : null}
      </View>
      {logoutError ? <View style={tw`px-5 pt-4`}><AdminError error={logoutError} /></View> : null}
      <Slot />
    </View>
  </View>;
}
