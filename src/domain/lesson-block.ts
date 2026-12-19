/**
 * Bilingual content-block contract shared by lessons and admin preview.
 * The type field identifies which properties a renderer may read; content and image paths are validated again by the backend before publication.
 */
export type LessonSource = { documentId: string; page: number };

export type LessonBlock = (
  | { type: "heading"; text: string; textBn: string; level: 2 | 3 }
  | { type: "paragraph"; text: string; textBn: string }
  | { type: "list"; items: string[]; itemsBn: string[] }
  | {
      type: "table";
      headers: string[];
      headersBn: string[];
      rows: string[][];
      rowsBn: string[][];
    }
  | {
      type: "image";
      src: string;
      conceptReviewed?: boolean;
      alt: string;
      altBn: string;
      width: number;
      height: number;
    }
) & { sources?: LessonSource[] };
