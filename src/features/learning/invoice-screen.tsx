import { Stack, useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Platform, View } from "react-native";
import tw from "twrnc";
import {
  AppText as Text,
  Button,
  Header,
  Screen,
  TopNavigation,
} from "@/components/app-ui";
import { ErrorNotice, Loading } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { useProviderSession } from "@/features/auth/provider-session";
import { SessionGate } from "@/features/auth/session-gate";
import { errorCode } from "@/lib/http/api-error";
import { downloadInvoice } from "./download-invoice";
import { invoiceDocument } from "./invoice-document";
import { useBadgeInvoice, useBadgePaymentMode } from "./use-badge-invoices";
import { useModuleNavigation } from "./use-module-navigation";

export function InvoiceScreen({ reference }: { reference: string }) {
  const { profile, isCurrentSession } = useProviderSession();
  const i18n = useI18n();
  const { t } = i18n;
  const back = useModuleNavigation(undefined, true);
  const mode = useBadgePaymentMode();
  const manual = mode.data === "manual" && !mode.error;
  const invoice = useBadgeInvoice(reference, manual);
  const request = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<
    | "invoicePdfSaved"
    | "invoiceDownloadStarted"
    | "invoiceDownloadFailed"
    | null
  >(null);
  useFocusEffect(
    useCallback(
      () => () => {
        request.current?.abort();
        request.current = null;
        setBusy(false);
        setFeedback(null);
      },
      [],
    ),
  );
  if (!profile) return <SessionGate />;
  const error = mode.error || invoice.error;
  const doc =
    manual &&
    !mode.isFetching &&
    !invoice.isFetching &&
    !error &&
    invoice.data &&
    invoiceDocument(invoice.data, i18n);
  const save = async () => {
    if (!doc || request.current) return;
    const controller = new AbortController();
    const active = () => isCurrentSession() && !controller.signal.aborted;
    request.current = controller;
    setBusy(true);
    setFeedback(null);
    try {
      if ((await downloadInvoice(doc, active)) && active())
        setFeedback(
          Platform.OS === "web" ? "invoiceDownloadStarted" : "invoicePdfSaved",
        );
    } catch {
      if (active()) setFeedback("invoiceDownloadFailed");
    } finally {
      if (active()) {
        setBusy(false);
        request.current = null;
      }
    }
  };
  return (
    <Screen scroll>
      <Stack.Screen
        options={{ header: () => <TopNavigation onBack={back} /> }}
      />
      <Header title={t("invoiceTitle")} />
      {error ? (
        <>
          <ErrorNotice code={errorCode(error)} />
          <Button
            label={t("retry")}
            onPress={() =>
              void (mode.error ? mode.refetch() : invoice.refetch())
            }
          />
        </>
      ) : mode.data === "demo" ? (
        <ErrorNotice code="not_found" />
      ) : !doc ? (
        <Loading />
      ) : (
        <View style={tw`gap-4`}>
          <View style={tw`border border-gray-200 px-4`}>
            {doc.rows.map(({ label, value }) => (
              <View key={label} style={tw`py-3 border-b border-gray-100`}>
                <Text style={tw`text-sm text-gray-600`}>{label}</Text>
                <Text
                  selectable
                  style={tw`text-lg text-gray-900 font-semibold`}
                >
                  {value}
                </Text>
              </View>
            ))}
          </View>
          {doc.instructions.map((note) => (
            <Text selectable key={note} style={tw`text-base leading-7`}>
              {note}
            </Text>
          ))}
          <Text selectable style={tw`text-base leading-7 text-gray-700`}>
            {doc.support}
          </Text>
          <Button
            label={t(busy ? "loading" : "invoiceDownload")}
            onPress={() => void save()}
            disabled={busy || invoice.isFetching}
          />
          {feedback && <Text accessibilityRole="alert">{t(feedback)}</Text>}
          <Button
            label={t("returnProfile")}
            variant="secondary"
            onPress={back}
          />
        </View>
      )}
    </Screen>
  );
}
