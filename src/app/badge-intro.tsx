import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import tw from 'twrnc';

import { Button, colors, Header, HeadingText, InfoRow, Screen } from '@/components/app-ui';
import { useApp } from '@/context/app-context';
import { useI18n } from '@/context/i18n-context';
import { badgeDetails, BadgeType, categories } from '@/data/app-data';

function getBadge(value?: string): BadgeType {
  return value === 'fundamental' ? 'fundamental' : 'safety';
}

export default function BadgeIntroScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ badge?: string }>();
  const badge = getBadge(params.badge);
  const detail = badgeDetails[badge];
  const { profile } = useApp();
  const { language, t } = useI18n();
  const service = categories.find((category) => category.name === profile.service) ?? categories[0];
  const serviceLabel = language === 'bn' ? service.labelBn : service.name;

  return (
    <Screen scroll>
      <Header
        title={language === 'bn' ? detail.titleBn : detail.title}
        subtitle={badge === 'fundamental' ? t('learningPath', { service: serviceLabel }) : t('allProviders')}
      />

      <View style={[tw`rounded-3xl p-5 mb-7`, { backgroundColor: colors.accentSoft }]}>
        <HeadingText style={[tw`text-sm font-bold uppercase tracking-wider`, { color: colors.accent }]}>{t('whyThisMatters')}</HeadingText>
        <HeadingText style={tw`text-xl font-bold text-gray-950 mt-3`}>{t('standOut')}</HeadingText>
        <View style={tw`mt-4`}>
          <Text style={tw`text-base text-gray-700 mb-2`}>✓ {t('visibility')}</Text>
          <Text style={tw`text-base text-gray-700`}>✓ {t('increaseTrust')}</Text>
        </View>
      </View>

      <HeadingText style={tw`text-lg font-bold text-gray-950`}>{t('courseContent')}</HeadingText>
      <View style={tw`mt-2`}>
        <InfoRow icon="5" title={t('fiveLessons')} detail={t('shortCards')} />
        <InfoRow icon="10" title={t('tenQuestions')} detail={t('checkLearned')} />
        <InfoRow icon="20" title={t('twentyMinutes')} detail={t('ownPace')} />
      </View>

      <HeadingText style={tw`text-lg font-bold text-gray-950 mt-7 mb-3`}>{t('skillsLearn')}</HeadingText>
      <View style={tw`flex-row flex-wrap mb-7`}>
        {(language === 'bn' ? detail.skillsBn : detail.skills).map((skill) => (
          <View key={skill} style={tw`bg-gray-100 rounded-full px-4 py-3 mr-2 mb-2`}>
            <Text style={tw`text-sm font-medium text-gray-700`}>{skill}</Text>
          </View>
        ))}
      </View>

      <View style={tw`border border-gray-200 rounded-2xl p-5 mb-5`}>
        <HeadingText style={tw`text-xs font-bold uppercase tracking-wider text-gray-400`}>{t('unlockAfter')}</HeadingText>
        <View style={tw`flex-row items-end mt-2`}>
          <Text style={tw`text-3xl font-bold text-gray-950`}>{t('price')}</Text>
          <Text style={tw`text-sm text-gray-500 mb-1 ml-2`}>{t('oneTime')}</Text>
        </View>
        <Text style={tw`text-sm text-gray-500 mt-2`}>{t('easyPayment')}</Text>
      </View>

      <Button
        label={t('getStarted')}
        onPress={() => router.push({ pathname: '/lessons', params: { badge } })}
      />
    </Screen>
  );
}
