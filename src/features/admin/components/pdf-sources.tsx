import type { AdminCourseDetail } from "../admin-model";

export type PdfSourcesProps = {
  id: string;
  version: number;
  disabled: boolean;
  currentLesson?: number;
  onApply: (
    operation: string,
    lesson?: number,
  ) => Promise<AdminCourseDetail | null>;
};

// Course Studio is a browser dashboard.
export default function PdfSources(_props: PdfSourcesProps) {
  return null;
}
