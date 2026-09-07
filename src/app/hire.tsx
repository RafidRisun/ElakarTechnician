import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import tw from 'twrnc';

import { colors, Header, Screen } from '@/components/app-ui';
import { useI18n } from '@/context/i18n-context';
import { categories } from '@/data/app-data';

export default function HireScreen() {
  const router = useRouter();
  const { language, t } = useI18n();

  return (
    <Screen scroll>
      <Header title={t('hireSomeone')} subtitle={t('hireSubtitle')} />
      <View style={tw`gap-3`}>
        {categories.map((category) => (
          <Pressable
            key={category.name}
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/mechanics',
                params: { category: category.name },
              })
            }
            style={({ pressed }) => [
              tw`flex-row items-center border border-gray-200 rounded-2xl px-4 py-5 bg-white`,
              pressed && tw`bg-gray-50`,
            ]}>
            <View style={[tw`w-12 h-12 rounded-2xl items-center justify-center mr-4`, { backgroundColor: colors.accentSoft }]}>
              <Text style={tw`text-xl`}>{category.icon}</Text>
            </View>
            <View style={tw`flex-1`}>
              <Text style={tw`text-base font-semibold text-gray-950`}>
                {language === 'bn' ? category.labelBn : category.name}
              </Text>
              <Text style={tw`text-sm text-gray-500 mt-1`}>
                {language === 'bn' ? category.descriptionBn : category.description}
              </Text>
            </View>
            <Text style={tw`text-2xl text-gray-400`}>›</Text>
          </Pressable>
        ))}
      </View>
      <View style={tw`mt-8 rounded-2xl bg-gray-50 p-4`}>
        <Text style={tw`text-sm leading-5 text-gray-600`}>
          {t('guestNoAccount')}
        </Text>
      </View>
    </Screen>
  );
}
