import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import tw from 'twrnc';

import { Button, colors, LanguageToggle, Screen } from '@/components/app-ui';
import { useApp } from '@/context/app-context';
import { useI18n } from '@/context/i18n-context';
import { badgeDetails, BadgeType, categories } from '@/data/app-data';

export default function ProfileScreen() {
  const router = useRouter();
  const { profile, badges } = useApp();
  const { language, t } = useI18n();
  const service = categories.find((category) => category.name === profile.service) ?? categories[0];
  const profileRows = [
    [t('phone'), profile.phone],
    [t('homeAddress'), profile.address],
    [t('workshop'), profile.workshopAddress],
    [t('gender'), profile.gender === 'Male' ? t('male') : profile.gender === 'Female' ? t('female') : t('other')],
    [t('dateOfBirth'), profile.dateOfBirth],
  ];
  const initials = profile.name
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <Screen scroll>
      <View style={tw`pt-6 flex-row items-center justify-between`}>
        <Text style={tw`text-xl font-bold text-gray-950`}>{t('brand')}</Text>
        <View style={tw`flex-row items-center gap-3`}>
          <LanguageToggle />
          <Pressable accessibilityRole="button" onPress={() => router.replace('/choose')} hitSlop={10}>
            <Text style={tw`text-sm font-medium text-gray-500`}>{t('signOut')}</Text>
          </Pressable>
        </View>
      </View>

      <View style={tw`items-center pt-10 pb-7`}>
        <View style={[tw`w-24 h-24 rounded-full items-center justify-center`, { backgroundColor: colors.accentSoft }]}>
          <Text style={[tw`text-3xl font-bold`, { color: colors.accent }]}>{initials}</Text>
        </View>
        <Text style={tw`text-2xl font-bold text-gray-950 mt-4`}>{profile.name}</Text>
        <View style={[tw`rounded-full px-4 py-2 mt-2`, { backgroundColor: colors.accentSoft }]}>
          <Text style={[tw`text-sm font-semibold`, { color: colors.accent }]}>
            {language === 'bn' ? service.labelBn : service.name}
          </Text>
        </View>
      </View>

      <View style={tw`flex-row items-center justify-between mb-3`}>
        <Text style={tw`text-lg font-bold text-gray-950`}>{t('badges')}</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/badges')}>
          <Text style={[tw`text-sm font-semibold`, { color: colors.accent }]}>{t('viewAll')}</Text>
        </Pressable>
      </View>

      <View style={tw`flex-row gap-3 mb-6`}>
        {(Object.keys(badges) as BadgeType[]).map((badge) => (
          <View
            key={badge}
            style={[
              tw`flex-1 min-h-28 rounded-2xl border p-4 justify-between`,
              badges[badge]
                ? { borderColor: '#99F6E4', backgroundColor: colors.accentSoft }
                : tw`border-gray-200 bg-gray-50`,
            ]}>
            <Text style={tw`text-xl`}>{badges[badge] ? '✓' : '○'}</Text>
            <View>
              <Text style={tw`text-sm font-semibold text-gray-900`}>
                {language === 'bn' ? badgeDetails[badge].labelBn : badgeDetails[badge].label}
              </Text>
              <Text style={tw`text-xs text-gray-500 mt-1`}>{badges[badge] ? t('unlocked') : t('locked')}</Text>
            </View>
          </View>
        ))}
      </View>

      {Object.values(badges).some((unlocked) => !unlocked) ? (
        <View style={tw`mb-8`}>
          <Button label={t('unlockBadges')} onPress={() => router.push('/badges')} />
        </View>
      ) : null}

      <Text style={tw`text-lg font-bold text-gray-950 mb-2`}>{t('personalInformation')}</Text>
      <View style={tw`border border-gray-200 rounded-2xl px-4`}>
        {profileRows.map(([label, value], index) => (
          <View
            key={label}
            style={[tw`py-4`, index < profileRows.length - 1 && tw`border-b border-gray-100`]}>
            <Text style={tw`text-xs text-gray-400`}>{label}</Text>
            <Text style={tw`text-base text-gray-900 mt-1`}>{value}</Text>
          </View>
        ))}
      </View>
    </Screen>
  );
}
