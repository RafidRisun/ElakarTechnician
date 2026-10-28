/**
 * Course-route adapter normalizing the dynamic id for the editor. Keying by
 * course ID gives a different course its own editor state instead of reusing another draft.
 */
import { useLocalSearchParams } from "expo-router";
import { AdminCourseEditor } from "@/features/admin/components/course-editor";
export default function AdminCourseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const courseId = Array.isArray(id) ? id[0] : id;
  return <AdminCourseEditor key={courseId} id={courseId} />;
}
