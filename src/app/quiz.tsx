import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import tw from 'twrnc';

import { Button, colors, Header, HeadingText, ProgressBar, Screen } from '@/components/app-ui';
import { useI18n } from '@/context/i18n-context';
import { BadgeType, quizQuestions } from '@/data/app-data';

function getBadge(value?: string): BadgeType {
  return value === 'fundamental' ? 'fundamental' : 'safety';
}

export default function QuizScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ badge?: string }>();
  const { formatNumber, language, t } = useI18n();
  const badge = getBadge(params.badge);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const question = quizQuestions[index];

  const next = () => {
    if (selected === null) return;
    const nextScore = score + (selected === question.answer ? 1 : 0);
    if (index === quizQuestions.length - 1) {
      router.replace({
        pathname: '/badge-complete',
        params: { badge, score: String(nextScore) },
      });
      return;
    }
    setScore(nextScore);
    setIndex((current) => current + 1);
    setSelected(null);
  };

  return (
    <Screen scroll contentStyle={tw`justify-between`}>
      <View>
        <Header title={t('quickQuiz')} subtitle={t('chooseBest')} />
        <View style={tw`flex-row justify-between mb-3`}>
          <Text style={tw`text-sm font-semibold text-gray-700`}>
            {t('questionOf', { current: formatNumber(index + 1), total: formatNumber(quizQuestions.length) })}
          </Text>
          <Text style={tw`text-sm text-gray-400`}>
            {formatNumber(Math.round(((index + 1) / quizQuestions.length) * 100))}%
          </Text>
        </View>
        <ProgressBar progress={(index + 1) / quizQuestions.length} />

        <HeadingText style={tw`text-2xl font-bold leading-9 text-gray-950 mt-10 mb-7`}>
          {language === 'bn' ? question.questionBn : question.question}
        </HeadingText>
        <View style={tw`gap-3`}>
          {(language === 'bn' ? question.optionsBn : question.options).map((option, optionIndex) => {
            const isSelected = selected === optionIndex;
            return (
              <Pressable
                key={option}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                onPress={() => setSelected(optionIndex)}
                style={[
                  tw`min-h-16 rounded-2xl border px-4 py-4 flex-row items-center`,
                  isSelected
                    ? { borderColor: colors.accent, backgroundColor: colors.accentSoft }
                    : tw`border-gray-200 bg-white`,
                ]}>
                <View
                  style={[
                    tw`w-6 h-6 rounded-full border-2 items-center justify-center mr-3`,
                    isSelected ? { borderColor: colors.accent } : tw`border-gray-300`,
                  ]}>
                  {isSelected ? <View style={[tw`w-3 h-3 rounded-full`, { backgroundColor: colors.accent }]} /> : null}
                </View>
                <Text style={tw`flex-1 text-base text-gray-800`}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={tw`pt-8 pb-3`}>
        <Button
          label={index === quizQuestions.length - 1 ? t('finishQuiz') : t('nextQuestion')}
          onPress={next}
          disabled={selected === null}
        />
      </View>
    </Screen>
  );
}
