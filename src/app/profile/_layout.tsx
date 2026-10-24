import { Stack } from 'expo-router';
import { SessionGate } from '@/components/feedback';
import { useApp } from '@/context/app-context';
import { ProfileFlowProvider } from '@/context/profile-context';

export default function ProfileLayout() {
  const { profile, loading } = useApp();
  if (loading || !profile) return <SessionGate />;
  return <ProfileFlowProvider key={profile.id} profile={profile}>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#ffffff' } }} />
  </ProfileFlowProvider>;
}
