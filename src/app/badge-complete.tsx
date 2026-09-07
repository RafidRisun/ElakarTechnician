import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import tw from 'twrnc';

import { Button, colors, LanguageToggle, Screen } from '@/components/app-ui';
import { useApp } from '@/context/app-context';
import { useI18n } from '@/context/i18n-context';
import { badgeDetails, BadgeType } from '@/data/app-data';

function getBadge(value?: string): BadgeType {
  return value === 'fundamental' ? 'fundamental' : 'safety';
}

export default function BadgeCompleteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ badge?: string; score?: string }>();
  const badge = getBadge(params.badge);
  const { unlockBadge } = useApp();
  const { formatNumber, language, t } = useI18n();
  const score = Number(params.score ?? 0);
  const detail = badgeDetails[badge];
  const badgeLabel = language === 'bn' ? detail.labelBn : detail.label.toUpperCase();

  const unlock = () => {
    unlockBadge(badge);
    router.replace('/profile');
  };

  return (
    <Screen scroll contentStyle={tw`py-8`}>
      <View style={tw`items-end mb-6`}>
        <LanguageToggle />
      </View>
      <View style={tw`items-center`}>
        <View style={[tw`w-24 h-24 rounded-full items-center justify-center`, { backgroundColor: colors.accentSoft }]}>
          <Text style={[tw`text-4xl font-bold`, { color: colors.accent }]}>✓</Text>
        </View>
        <Text style={[tw`text-sm font-bold uppercase tracking-widest mt-8`, { color: colors.accent }]}>{t('badgeReady')}</Text>
        <Text style={tw`text-3xl font-bold leading-10 text-center text-gray-950 mt-3`}>
          {language === 'bn' ? detail.titleBn : detail.title}
        </Text>
        <Text style={tw`text-base leading-7 text-center text-gray-600 mt-5`}>
          {t('completionMessage', { badge: badgeLabel })}
        </Text>

        <View style={tw`w-full flex-row rounded-2xl bg-gray-50 mt-7 p-5`}>
          <View style={tw`flex-1 border-r border-gray-200 items-center`}>
            <Text style={tw`text-2xl font-bold text-gray-950`}>{formatNumber(score)}/{formatNumber(10)}</Text>
            <Text style={tw`text-xs text-gray-500 mt-1`}>{t('quizScore')}</Text>
          </View>
          <View style={tw`flex-1 items-center`}>
            <Text style={tw`text-2xl font-bold text-gray-950`}>{t('price')}</Text>
            <Text style={tw`text-xs text-gray-500 mt-1`}>{t('oneTimePrice')}</Text>
          </View>
        </View>

        <View style={tw`w-full mt-8 gap-3`}>
          <Button label={t('unlockBkash')} onPress={unlock} />
          <Button label={t('maybeLater')} variant="text" onPress={() => router.replace('/profile')} />
        </View>
        <Text style={tw`text-xs text-center text-gray-400 mt-4`}>{t('demoPayment')}</Text>
      </View>
    </Screen>
  );
}
