import { useApp } from '@/context/app-context';
import { Course } from '@/lib/api';
import { useApiResource } from './use-api-resource';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

export function useCourse(badge: string | undefined) {
  const { profile } = useApp();
  const valid = badge === 'fundamental' || badge === 'safety';
  const result = useApiResource<Course>(profile && valid ? '/courses/' + badge : null, profile?.id);
  const { reload } = result;
  useFocusEffect(useCallback(() => { reload(); }, [reload]));
  return { course: result.data, setCourse: result.setData, loading: result.loading, error: valid ? result.error : 'not_found', reload: result.reload };
}
