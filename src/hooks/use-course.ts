import { useApp } from '@/context/app-context';
import { Course } from '@/lib/api';
import { useApiResource } from './use-api-resource';

export function useCourse(badge: string | undefined) {
  const { profile } = useApp();
  const valid = badge === 'fundamental' || badge === 'safety';
  const result = useApiResource<Course>(profile && valid ? '/courses/' + badge : null, profile?.id);
  return { course: result.data, setCourse: result.setData, loading: result.loading, error: valid ? result.error : 'not_found', reload: result.reload };
}
