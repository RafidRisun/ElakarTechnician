import { useCallback, useState } from 'react';
import { SessionGate, ErrorNotice } from '@/components/feedback';
import { api, Attempt } from '@/lib/api';
import { useFocusEffect, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import tw from 'twrnc';

import { colors, Header, HeadingText, Screen } from '@/components/app-ui';
import { useApp } from '@/context/app-context';
import { useI18n } from '@/context/i18n-context';
import { badgeDetails, BadgeType, categories } from '@/data/app-data';

const badgeOrder: BadgeType[] = ['fundamental', 'safety'];

export default function BadgesScreen() {
  const router = useRouter();
  const { badges, profile } = useApp();
  const { language, t } = useI18n();
  const [pending, setPending] = useState<Attempt[]>([]);
  const [pendingError, setPendingError] = useState(false);
  useFocusEffect(useCallback(() => {
    if (!profile) return;
    let active = true;
    api<Attempt[]>('/me/pending-badges').then(items => { if (active) { setPending(items); setPendingError(false); } }).catch(() => { if (active) setPendingError(true); });
    return () => { active = false; };
  }, [profile]));
  if (!profile) return <SessionGate />;
  const service = categories.find((category) => category.name === profile.service) ?? categories[0];

  return (
    <Screen scroll>
      <Header title={t('yourBadges')} subtitle={t('badgesSubtitle')} />
      <ErrorNotice code={pendingError ? 'network_error' : null} />
      {pending.map(attempt => <Pressable key={attempt.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/badge-complete', params: { attempt: attempt.id } })} style={tw`p-5 mb-4 rounded-2xl bg-amber-50`}><Text style={tw`font-bold text-amber-900`}>{t('resumePayment')} · {t(attempt.badge)}</Text></Pressable>)}
      <View style={tw`gap-4`}>
        {badgeOrder.map((badge) => {
          const detail = badgeDetails[badge];
          const unlocked = badges[badge];
          return (
            <Pressable
              key={badge}
              accessibilityRole="button"
              disabled={unlocked}
              onPress={() => router.push({ pathname: '/badge-intro', params: { badge } })}
              style={({ pressed }) => [
                tw`rounded-3xl border p-5`,
                unlocked
                  ? { backgroundColor: colors.accentSoft, borderColor: '#99F6E4' }
                  : tw`bg-white border-gray-200`,
                pressed && tw`opacity-75`,
              ]}>
              <View style={tw`flex-row items-start`}>
                <View
                  style={[
                    tw`w-14 h-14 rounded-full border-2 items-center justify-center mr-4`,
                    unlocked
                      ? { backgroundColor: '#CCFBF1', borderColor: colors.accent }
                      : tw`bg-gray-50 border-gray-300`,
                  ]}>
                  <Text style={tw`text-xl`}>{unlocked ? '✓' : '◇'}</Text>
                </View>
                <View style={tw`flex-1`}>
                  <HeadingText style={tw`text-lg font-bold text-gray-950`}>
                    {language === 'bn' ? detail.titleBn : detail.title}
                  </HeadingText>
                  <Text style={tw`text-sm leading-5 text-gray-500 mt-2`}>
                    {language === 'bn' ? detail.descriptionBn : detail.description}
                  </Text>
                </View>
              </View>
              <View style={tw`border-t border-gray-100 mt-5 pt-4 flex-row items-center justify-between`}>
                <Text style={tw`text-sm text-gray-600`}>
                  {badge === 'fundamental'
                    ? language === 'bn'
                      ? service.labelBn
                      : service.name
                    : t('allProviders')}
                </Text>
                <Text style={[tw`text-sm font-semibold`, unlocked ? { color: colors.accent } : tw`text-gray-900`]}>
                  {unlocked ? t('earned') : `${t('start')}  ›`}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
