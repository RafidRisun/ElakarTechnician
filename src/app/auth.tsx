import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import tw from 'twrnc';

import { Button, ChoiceChip, colors, Field, Header, Screen } from '@/components/app-ui';
import { useApp } from '@/context/app-context';
import { useI18n } from '@/context/i18n-context';
import { categories, ServiceCategory } from '@/data/app-data';

type Mode = 'signup' | 'signin';

export default function AuthScreen() {
  const router = useRouter();
  const { register, signInDemo } = useApp();
  const { language, t } = useI18n();
  const [mode, setMode] = useState<Mode>('signup');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [workshopAddress, setWorkshopAddress] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [service, setService] = useState<ServiceCategory | null>(null);
  const [pin, setPin] = useState('');

  const submit = () => {
    if (mode === 'signin') {
      if (!phone.trim() || pin.length < 4) {
        Alert.alert(t('checkDetails'), t('enterPhonePin'));
        return;
      }
      signInDemo(phone.trim());
      router.replace('/profile');
      return;
    }

    if (!name.trim() || !address.trim() || !phone.trim() || !workshopAddress.trim() || !gender || !dateOfBirth.trim() || !service || pin.length < 4) {
      Alert.alert(t('completeProfile'), t('fillEveryField'));
      return;
    }
    register({
      name: name.trim(),
      address: address.trim(),
      phone: phone.trim(),
      workshopAddress: workshopAddress.trim(),
      gender,
      dateOfBirth: dateOfBirth.trim(),
      service,
    });
    router.replace('/profile');
  };

  return (
    <Screen scroll keyboard>
      <Header
        title={mode === 'signup' ? t('signupTitle') : t('signinTitle')}
        subtitle={mode === 'signup' ? t('signupSubtitle') : t('signinSubtitle')}
      />

      <View style={tw`flex-row rounded-2xl bg-gray-100 p-1 mb-7`}>
        {(['signup', 'signin'] as const).map((item) => (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === item }}
            onPress={() => setMode(item)}
            style={[tw`flex-1 py-3 rounded-xl items-center`, mode === item && tw`bg-white`]}>
            <Text style={[tw`font-semibold`, mode === item ? tw`text-gray-950` : tw`text-gray-500`]}>
              {item === 'signup' ? t('signup') : t('signin')}
            </Text>
          </Pressable>
        ))}
      </View>

      {mode === 'signup' ? (
        <>
          <Field label={t('fullName')} placeholder={t('fullNamePlaceholder')} value={name} onChangeText={setName} autoCapitalize="words" />
          <Field label={t('homeAddress')} placeholder={t('areaCity')} value={address} onChangeText={setAddress} multiline />
          <Field label={t('phoneNumber')} placeholder="01XXXXXXXXX" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <Field
            label={t('workshopAddress')}
            placeholder={t('workshopPlaceholder')}
            value={workshopAddress}
            onChangeText={setWorkshopAddress}
            multiline
          />

          <Text style={tw`text-sm font-medium text-gray-700 mb-2`}>{t('gender')}</Text>
          <View style={tw`flex-row flex-wrap mb-2`}>
            {(
              [
                ['Male', t('male')],
                ['Female', t('female')],
                ['Other', t('other')],
              ] as const
            ).map(([value, label]) => (
              <ChoiceChip key={value} label={label} selected={gender === value} onPress={() => setGender(value)} />
            ))}
          </View>

          <Field label={t('dateOfBirth')} placeholder="DD/MM/YYYY" value={dateOfBirth} onChangeText={setDateOfBirth} />

          <Text style={tw`text-sm font-medium text-gray-700 mb-2`}>{t('yourService')}</Text>
          <View style={tw`flex-row flex-wrap mb-3`}>
            {categories.map((category) => (
              <ChoiceChip
                key={category.name}
                label={language === 'bn' ? category.labelBn : category.name}
                selected={service === category.name}
                onPress={() => setService(category.name)}
              />
            ))}
          </View>
        </>
      ) : (
        <Field label={t('phoneNumber')} placeholder="01XXXXXXXXX" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      )}

      <Field
        label={t('fourDigitPin')}
        placeholder="• • • •"
        value={pin}
        onChangeText={(value) => setPin(value.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        secureTextEntry
      />

      <View style={tw`mt-3`}>
        <Button label={mode === 'signup' ? t('createProfile') : t('signin')} onPress={submit} />
      </View>
      <Text style={[tw`text-xs text-center mt-4`, { color: colors.muted }]}>{t('demoData')}</Text>
    </Screen>
  );
}
