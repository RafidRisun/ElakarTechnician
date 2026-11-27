import { NotoSansBengali_400Regular } from "@expo-google-fonts/noto-sans-bengali/400Regular";
import { Asset } from "expo-asset";
import { Directory, File } from "expo-file-system";
import { printToFileAsync } from "expo-print";
import type { InvoiceDocument } from "./invoice-document";

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export async function downloadInvoice(
  doc: InvoiceDocument,
  active: () => boolean,
) {
  const font = await Asset.fromModule(
    NotoSansBengali_400Regular,
  ).downloadAsync();
  if (!font.localUri) throw new Error("Invoice font unavailable");
  const fontData = await new File(font.localUri).base64();
  const rows = doc.rows
    .map(
      ({ label, value }) =>
        `<tr><th>${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  const notes = [...doc.instructions, doc.support]
    .map((note) => `<p>${escapeHtml(note)}</p>`)
    .join("");
  const html = `<!DOCTYPE html><html lang="${doc.language}"><head><meta charset="utf-8"><style>
    @font-face{font-family:Invoice;src:url(data:font/ttf;base64,${fontData}) format('truetype')}
    @page{margin:0} body{font:16px/1.65 Invoice,sans-serif;color:#18181b;margin:48px}
    h1{font-weight:normal;color:#265f8a;font-size:30px}table{border-collapse:collapse;width:100%;margin:24px 0;table-layout:fixed}
    td,th{text-align:left;vertical-align:top;border-bottom:1px solid #ddd;padding:9px 5px;overflow-wrap:anywhere}
    th{font-weight:normal;width:46%;color:#444}
    </style></head><body><h1>${escapeHtml(doc.title)}</h1><table>${rows}</table>${notes}</body></html>`;
  if (!active()) return false;
  const rendered = new File(
    (await printToFileAsync({ html, width: 595, height: 842 })).uri,
  );
  try {
    if (!active()) return false;
    let directory: Directory;
    try {
      directory = await Directory.pickDirectoryAsync();
    } catch (error) {
      if (
        error instanceof Error &&
        /cancelled by the user/i.test(error.message)
      )
        return false;
      throw error;
    }
    if (!active()) return false;
    const names = new Set(directory.list().map((entry) => entry.name));
    let name = doc.filename;
    for (let copy = 2; names.has(name); copy++) {
      name = doc.filename.replace(/\.pdf$/, ` (${copy}).pdf`);
    }
    const bytes = await rendered.bytes();
    if (!active()) return false;
    const destination = directory.createFile(name, "application/pdf");
    try {
      await destination.write(bytes);
    } catch (error) {
      destination.delete();
      throw error;
    }
    return true;
  } finally {
    rendered.delete();
  }
}
