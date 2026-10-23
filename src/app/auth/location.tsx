import { useRouter } from 'expo-router';
import { AppText, Button } from '@/components/app-ui';
import LocationPicker from '@/components/location-picker';
import { SignupGuard, SignupProgress } from '@/components/signup-step';
import { useI18n } from '@/context/i18n-context';
import { useSignup } from '@/context/signup-context';
import { useLocationArea } from '@/hooks/use-location-area';
import tw from 'twrnc';

export default function SignupLocation() {
  return <SignupGuard step={2}><LocationContent /></SignupGuard>;
}

function LocationContent() {
  const { draft, update } = useSignup();
  const { t, language } = useI18n();
  const area = useLocationArea(draft.location, language);
  const router = useRouter();
  return <LocationPicker fullScreen
    value={draft.location} onChange={location => update({ location, area: '' })}
    continueLabel={t('signupLocationContinue')} continueDisabled={!area.area}
    selectionHint={t('signupPinSelected')}
    panelContent={<>
      <SignupProgress step={3} />
      {draft.location && <>
        <AppText style={tw`text-sm font-semibold text-gray-800`}>{t('approximateArea')}</AppText>
        <AppText testID="signup-detected-area" accessibilityLiveRegion="polite" style={tw`text-sm text-gray-700 leading-5`}>
          {area.loading ? t('signupAreaLoading') : area.area}
        </AppText>
        {area.failed && <>
          <AppText accessibilityRole="alert" style={tw`text-sm text-red-700 leading-5`}>{t('signupAreaUnavailable')}</AppText>
          <Button label={t('retry')} onPress={area.retry} variant="secondary" />
        </>}
      </>}
      <AppText style={tw`text-xs text-gray-500 leading-5`}>{t('publicLocationNote')}</AppText>
    </>}
    onContinue={location => {
      if (!area.area) return;
      update({ location, area: area.area });
      router.push('/auth/photo');
    }}
  />;
}
