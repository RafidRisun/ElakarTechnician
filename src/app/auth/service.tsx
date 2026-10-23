import { useRouter } from 'expo-router';
import { View } from 'react-native';
import tw from 'twrnc';
import { Header, Screen } from '@/components/app-ui';
import { SignupGuard, SignupProgress } from '@/components/signup-step';
import Card from '@/components/ui/Card';
import { useI18n } from '@/context/i18n-context';
import { useSignup } from '@/context/signup-context';
import { categories } from '@/data/app-data';

export default function ServiceStep() {
  const { language, t } = useI18n();
  const { draft, update } = useSignup();
  const router = useRouter();
  return <SignupGuard step={1}><Screen scroll>
    <SignupProgress step={2} />
    <Header title={t('yourService')} subtitle={t('signupServiceHelp')} />
    <View style={tw`gap-4`}>
      {categories.map(category => <Card key={category.name} selected={draft.service === category.name}
        option={{ title: language === 'bn' ? category.labelBn : category.name, detail: language === 'bn' ? category.descriptionBn : category.description, image: category.image }}
        onPress={() => { update({ service: category.name }); router.push('/auth/location'); }} />)}
    </View>
  </Screen></SignupGuard>;
}
