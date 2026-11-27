import type { useI18n } from "@/context/i18n-context";
import type { BadgeInvoice } from "./learning-model";

export function invoiceDocument(
  invoice: BadgeInvoice,
  {
    language,
    t,
    formatNumber,
  }: Pick<ReturnType<typeof useI18n>, "language" | "t" | "formatNumber">,
) {
  const issued = new Intl.DateTimeFormat(
    language === "bn" ? "bn-BD" : "en-GB",
    {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "long",
      year: "numeric",
    },
  ).format(new Date(invoice.createdAt));
  const instructions = invoice.enabled
    ? [t("invoiceActive")]
    : invoice.version > 0
      ? [t("invoiceDisabled")]
      : [
          t("invoiceReferenceHelp", { reference: invoice.reference }),
          t("invoiceReview"),
          t("invoicePaidHelp"),
        ];
  return {
    language,
    filename: `Elakar-Invoice-${invoice.reference}-${language}.pdf`,
    title: t("invoiceTitle"),
    rows: [
      { label: t("invoiceReference"), value: invoice.reference },
      { label: t("invoiceProvider"), value: invoice.providerName },
      { label: t("invoiceModule"), value: t(invoice.badge) },
      { label: t("invoiceCreated"), value: issued },
      {
        label: t("invoiceAmount"),
        value: t("invoiceMoney", { amount: formatNumber(invoice.amountBdt) }),
      },
      { label: t("invoiceRecipient"), value: invoice.recipient },
    ],
    instructions,
    support: t("invoiceSupport", { phone: invoice.supportPhone }),
  };
}

export type InvoiceDocument = ReturnType<typeof invoiceDocument>;
