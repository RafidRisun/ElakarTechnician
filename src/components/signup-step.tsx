import { PropsWithChildren } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import { useApp } from '@/context/app-context';
import { useI18n } from '@/context/i18n-context';
import { credentialsError, useSignup } from '@/context/signup-context';
import { useClientReady } from '@/hooks/use-client-ready';
import { AppText, Button, Header, Screen } from './app-ui';
import { ErrorNotice, Loading } from './feedback';
import tw from 'twrnc';

export function SignupGuard({ step, children }: PropsWithChildren<{ step: 0 | 1 | 2 | 3 }>) {
  const ready = useClientReady();
  const focused = useIsFocused();
  const { loading, profile } = useApp();
  const { draft, accountCreated, saving, completed, reset } = useSignup();
  const { t } = useI18n();
  const router = useRouter();
  // Retained stack entries must not redirect while another step is active.
  if (!focused) return null;
  if (!ready || loading) return <Screen><Loading /></Screen>;
  if (completed) return <Redirect href="/profile" />;
  // Browser history can bypass native removal prevention. Never render an
  // editable earlier step while the flow-level submission is still running.
  if (saving && step !== 3) return <Redirect href="/auth/photo" />;
  if (accountCreated) {
    if (!profile) return <Screen>
      <Header title={t('providerAccount')} />
      <ErrorNotice code="session_expired" />
      <Button label={t('signin')} onPress={() => {
        reset();
        router.replace({ pathname: '/auth', params: { mode: 'signin' } });
      }} />
    </Screen>;
    return step === 3 ? children : <Redirect href="/auth/photo" />;
  }
  if (profile) return <Redirect href="/profile" />;
  if (step > 0 && credentialsError(draft)) return <Redirect href="/auth" />;
  if (step > 1 && !draft.service) return <Redirect href="/auth/service" />;
  if (step > 2 && (!draft.location || draft.area.trim().length < 2)) return <Redirect href="/auth/location" />;
  return children;
}
export function SignupProgress({ step }: { step: number }) {
  const { t, formatNumber } = useI18n();
  return <AppText accessibilityLiveRegion="polite" style={tw`text-xs text-gray-500 pt-3`}>
    {t('signupProgress', { step: formatNumber(step), total: formatNumber(4) })}
  </AppText>;
}
