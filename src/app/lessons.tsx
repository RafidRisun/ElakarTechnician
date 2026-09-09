import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import tw from 'twrnc';

import { Button, colors, Header, HeadingText, ProgressBar, Screen } from '@/components/app-ui';
import { useI18n } from '@/context/i18n-context';
import { badgeDetails, BadgeType, lessons } from '@/data/app-data';

function getBadge(value?: string): BadgeType {
  return value === 'fundamental' ? 'fundamental' : 'safety';
}

export default function LessonsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ badge?: string }>();
  const { formatNumber, language, t } = useI18n();
  const badge = getBadge(params.badge);
  const [index, setIndex] = useState(0);
  const lesson = lessons[index];
  const finalLesson = index === lessons.length - 1;

  const next = () => {
    if (finalLesson) {
      router.replace({ pathname: '/quiz', params: { badge } });
      return;
    }
    setIndex((current) => current + 1);
  };

  return (
    <Screen contentStyle={tw`justify-between`}>
      <View>
        <Header
          title={t('studyModule')}
          subtitle={language === 'bn' ? badgeDetails[badge].titleBn : badgeDetails[badge].title}
        />
        <View style={tw`flex-row justify-between mb-3`}>
          <Text style={tw`text-sm font-semibold text-gray-700`}>
            {t('lessonOf', { current: formatNumber(index + 1), total: formatNumber(lessons.length) })}
          </Text>
          <Text style={tw`text-sm text-gray-400`}>{formatNumber(Math.round(((index + 1) / lessons.length) * 100))}%</Text>
        </View>
        <ProgressBar progress={(index + 1) / lessons.length} />

        <View style={tw`mt-10`}>
          <View style={[tw`w-14 h-14 rounded-2xl items-center justify-center`, { backgroundColor: colors.accentSoft }]}>
            <Text style={[tw`text-lg font-bold`, { color: colors.accent }]}>
              {formatNumber(index + 1).padStart(2, language === 'bn' ? '০' : '0')}
            </Text>
          </View>
          <HeadingText style={tw`text-3xl font-bold leading-10 text-gray-950 mt-6`}>
            {language === 'bn' ? lesson.titleBn : lesson.title}
          </HeadingText>
          <Text style={tw`text-lg leading-8 text-gray-600 mt-5`}>
            {language === 'bn' ? lesson.bodyBn : lesson.body}
          </Text>

          <View style={tw`border-l-4 border-teal-700 bg-gray-50 rounded-r-2xl p-5 mt-8`}>
            <HeadingText style={tw`text-xs font-bold uppercase tracking-wider text-gray-400`}>{t('remember')}</HeadingText>
            <Text style={tw`text-base font-medium leading-6 text-gray-800 mt-2`}>
              {language === 'bn' ? lesson.takeawayBn : lesson.takeaway}
            </Text>
          </View>
        </View>
      </View>

      <View style={tw`pb-3`}>
        <Button label={finalLesson ? t('startQuiz') : t('completeLesson')} onPress={next} />
      </View>
    </Screen>
  );
}
