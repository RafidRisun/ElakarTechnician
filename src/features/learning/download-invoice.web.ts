import { NotoSansBengali_400Regular } from "@expo-google-fonts/noto-sans-bengali/400Regular";
import { Asset } from "expo-asset";
import type { InvoiceDocument } from "./invoice-document";

export async function downloadInvoice(
  doc: InvoiceDocument,
  active: () => boolean,
) {
  // Load the browser PDF renderer only when a provider asks for a download.
  const { default: pdfMake } = await import("pdfmake/build/pdfmake");
  const font = new URL(
    Asset.fromModule(NotoSansBengali_400Regular).uri,
    window.location.href,
  ).href;
  pdfMake.addFonts({ Invoice: { normal: font } });
  const pdf = await pdfMake
    .createPdf({
      info: { title: doc.title },
      pageSize: "A4",
      pageMargins: [48, 48, 48, 48],
      defaultStyle: {
        font: "Invoice",
        fontSize: 12,
        lineHeight: 1.3,
        color: "#18181b",
      },
      content: [
        { text: doc.title, fontSize: 24, color: "#265f8a", marginBottom: 16 },
        {
          table: {
            widths: ["44%", "*"],
            body: doc.rows.map(({ label, value }) => [
              { text: label, color: "#404040" },
              value,
            ]),
          },
          layout: "lightHorizontalLines",
          marginBottom: 18,
        },
        ...[...doc.instructions, doc.support].map((text) => ({
          text,
          marginBottom: 9,
        })),
      ],
    })
    .getBlob();
  if (!active()) return false;
  const url = URL.createObjectURL(pdf);
  const link = document.createElement("a");
  link.href = url;
  link.download = doc.filename;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
  return true;
}
