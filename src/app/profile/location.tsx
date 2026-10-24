import { useState } from 'react';
import { useIsFocused, useRouter } from 'expo-router';
import { Screen } from '@/components/app-ui';
import { Loading } from '@/components/feedback';
import { ProviderLocationPicker } from '@/components/provider-location-picker';
import { useI18n } from '@/context/i18n-context';
import { useProfileFlow } from '@/context/profile-context';

export default function ProfileLocationScreen() {
  const { busy } = useProfileFlow();
  const focused = useIsFocused();
  if (busy || !focused) return <Screen><Loading /></Screen>;
  return <LocationContent />;
}
function LocationContent() {
  const { draft, update } = useProfileFlow();
  const [location, setLocation] = useState(draft.location);
  const { t } = useI18n();
  const router = useRouter();
  return <ProviderLocationPicker value={location} onChange={setLocation}
    continueLabel={t('profileLocationContinue')}
    onConfirm={(point, area) => { update({ location: point, area }); router.dismissTo('/profile/edit'); }}
  />;
}
