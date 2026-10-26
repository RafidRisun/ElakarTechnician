import { useLocalSearchParams } from 'expo-router';
import { AdminCourseEditor } from '@/components/admin/course-editor';
export default function AdminCourseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const courseId = Array.isArray(id) ? id[0] : id;
  return <AdminCourseEditor key={courseId} id={courseId} />;
}
