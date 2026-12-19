import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import tw from "twrnc";
import { AppText } from "@/components/app-ui";
import { ErrorNotice } from "@/components/feedback";
import { useI18n } from "@/context/i18n-context";
import { errorCode } from "@/lib/http/api-error";
import { requestId } from "@/lib/http/request-id";
import {
  completePdfUpload,
  latestPdfImport,
  listPdfUploads,
  readPdfPages,
  registerPdfUpload,
  startPdfImport,
  writePdfChunk,
  type PdfImport,
  type PdfPage,
} from "../admin-api";
import { useAdmin } from "../admin-session";
import { AdminButton, AdminPanel } from "./ui";
import type { PdfSourcesProps } from "./pdf-sources";

const chunkBytes = 1024 * 1024;
type SourceFile = {
  file: File;
  url: string;
  edition: string;
  permission: string;
};
type Document = NonNullable<
  NonNullable<PdfImport["result"]>["documents"]
>[number];
type Transfer = { bytes: number; hashing: boolean };

async function checksum(
  file: File,
  signal: AbortSignal,
  progress: (bytes: number) => void,
) {
  const hash = sha256.create();
  for (let offset = 0; offset < file.size; offset += chunkBytes) {
    if (signal.aborted) throw signal.reason;
    const bytes = new Uint8Array(
      await file.slice(offset, offset + chunkBytes).arrayBuffer(),
    );
    hash.update(bytes);
    progress(offset + bytes.byteLength);
  }
  return bytesToHex(hash.digest()).toUpperCase();
}

export default function PdfSources({
  id,
  version,
  disabled,
  currentLesson,
  onApply,
}: PdfSourcesProps) {
  const { user, generation, isCurrentGeneration } = useAdmin();
  const { language, t, formatNumber } = useI18n();
  const client = useQueryClient();
  const [files, setFiles] = useState<SourceFile[]>([]);
  const [transfers, setTransfers] = useState<Record<string, Transfer>>({});
  const urls = useRef(new Set<string>());
  const active = useRef<AbortController | null>(null);
  const operation = useRef<string | null>(null);
  const [working, setWorking] = useState(false);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = ["admin", generation, user?.id, "pdf-import", id] as const;
  const status = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => latestPdfImport(id, signal),
    refetchInterval: (query) =>
      query.state.data?.import &&
      ["queued", "working"].includes(query.state.data.import.state)
        ? 4000
        : query.state.data?.available === false
          ? 15000
          : false,
  });
  const job = status.data?.import;
  const processing = job?.state === "queued" || job?.state === "working";
  const busy = disabled || working || processing;
  const current = job?.draftVersion === version;

  useEffect(() => {
    const allocated = urls.current;
    return () => {
      active.current?.abort();
      allocated.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const change = (next: SourceFile[]) => {
    setFiles(next);
    setApproved(false);
    setError(null);
    operation.current = null;
  };

  const run = async (action: (signal: AbortSignal) => Promise<void>) => {
    if (active.current || busy) return;
    const controller = new AbortController();
    active.current = controller;
    setWorking(true);
    setError(null);
    try {
      await action(controller.signal);
    } catch (reason) {
      if (isCurrentGeneration(generation) && !controller.signal.aborted)
        setError(errorCode(reason));
    } finally {
      active.current = null;
      setWorking(false);
    }
  };

  const start = () =>
    run(async (signal) => {
      const previous = await listPdfUploads(id, version, signal);
      const selected: string[] = [];
      const digests = new Set<string>();
      const show = (url: string, bytes: number, hashing: boolean) => {
        if (isCurrentGeneration(generation))
          setTransfers((state) => ({ ...state, [url]: { bytes, hashing } }));
      };

      for (const item of files) {
        const { file, url } = item;
        const digest = await checksum(file, signal, (bytes) =>
          show(url, bytes, true),
        );
        if (digests.has(digest)) {
          setError("duplicate_pdf");
          return;
        }
        digests.add(digest);
        const edition = item.edition.trim();
        const permission = item.permission.trim();
        let upload =
          previous.find(
            (row) =>
              row.checksum === digest &&
              row.size === file.size &&
              row.name === file.name &&
              row.edition === edition &&
              row.permission === permission,
          ) ??
          (await registerPdfUpload(
            id,
            {
              id: requestId(),
              version,
              name: file.name,
              edition,
              permission,
              size: file.size,
              checksum: digest,
            },
            signal,
          ));
        show(url, upload.received, false);
        while (upload.received < file.size) {
          const offset = upload.received;
          upload = await writePdfChunk(
            id,
            upload.id,
            offset,
            file.slice(offset, offset + chunkBytes, "application/octet-stream"),
            signal,
          );
          show(url, upload.received, false);
        }
        if (!upload.completed)
          upload = await completePdfUpload(id, upload.id, signal);
        selected.push(upload.id);
      }

      operation.current ??= requestId();
      await client.cancelQueries({ queryKey: key, exact: true });
      const result = await startPdfImport(
        id,
        version,
        operation.current,
        selected,
        signal,
      );
      if (!isCurrentGeneration(generation)) return;
      client.setQueryData(key, { import: result, available: true });
      setApproved(false);
      operation.current = null;
    });

  const apply = (lesson?: number) =>
    run(async () => {
      if (!job || !approved || !current) return;
      await onApply(job.id, lesson);
      setApproved(false);
    });

  const jobLabel =
    job &&
    t(
      job.state === "queued"
        ? "aiImportQueued"
        : job.state === "ready"
          ? "aiImportReady"
          : job.state === "failed"
            ? "aiImportFailed"
            : job.result?.stage === "quota_wait"
              ? "aiQuotaWait"
              : job.result?.stage === "synthesizing"
                ? "aiSynthesizing"
                : "aiImportWorking",
    );
  return (
    <AdminPanel title={t("aiSources")} detail={t("aiSourcesDetail")}>
      {(status.isError || status.data?.available === false) && (
        <AppText accessibilityRole="alert" style={tw`text-amber-800`}>
          {t("aiUnavailableSetup")}
        </AppText>
      )}
      <input
        aria-label={t("aiChoosePdfs")}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        disabled={busy || !status.data?.available}
        onChange={(event) => {
          const selected = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          change([
            ...files,
            ...selected.map((file) => {
              const url = URL.createObjectURL(file);
              urls.current.add(url);
              return { file, url, edition: "", permission: "" };
            }),
          ]);
        }}
      />
      {files.map((item) => {
        const transfer = transfers[item.url];
        return (
          <View key={item.url} style={tw`gap-2 p-3 border border-slate-200`}>
            <AppText style={tw`font-semibold`}>{item.file.name}</AppText>
            <a href={item.url} target="_blank" rel="noreferrer">
              {t("aiPreviewPdf")}
            </a>
            <label>
              {t("aiEdition")}{" "}
              <input
                disabled={busy}
                value={item.edition}
                maxLength={255}
                onChange={(event) =>
                  change(
                    files.map((entry) =>
                      entry === item
                        ? { ...entry, edition: event.target.value }
                        : entry,
                    ),
                  )
                }
              />
            </label>
            <label>
              {t("aiPermission")}{" "}
              <input
                disabled={busy}
                value={item.permission}
                maxLength={1000}
                onChange={(event) =>
                  change(
                    files.map((entry) =>
                      entry === item
                        ? { ...entry, permission: event.target.value }
                        : entry,
                    ),
                  )
                }
              />
            </label>
            {transfer && (
              <AppText accessibilityLiveRegion="polite">
                {t(transfer.hashing ? "aiCheckingBytes" : "aiUploadedBytes", {
                  bytes: formatNumber(transfer.bytes),
                  total: formatNumber(item.file.size),
                })}
              </AppText>
            )}
            <AdminButton
              label={t("aiRemovePdf")}
              small
              secondary
              disabled={busy}
              onPress={() => {
                URL.revokeObjectURL(item.url);
                urls.current.delete(item.url);
                change(files.filter((entry) => entry !== item));
              }}
            />
          </View>
        );
      })}
      <AdminButton
        label={t("aiGenerateDraft")}
        onPress={() => void start()}
        testID="ai-import-start"
        disabled={
          busy ||
          !status.data?.available ||
          !files.length ||
          files.some((item) => !item.edition.trim() || !item.permission.trim())
        }
      />
      {working && !processing && (
        <AdminButton
          secondary
          label={t("aiPauseUpload")}
          onPress={() => active.current?.abort()}
        />
      )}
      <ErrorNotice
        code={
          error ??
          (status.error ? errorCode(status.error) : (job?.result?.code ?? null))
        }
      />
      {job && (
        <View style={tw`gap-3`}>
          <AppText accessibilityLiveRegion="polite" testID="ai-import-state">
            {jobLabel}
          </AppText>
          {job.result?.notes && <AppText>{job.result.notes[language]}</AppText>}
          {job.result?.documents?.map((document) => (
            <ReviewDocument
              key={`${job.id}:${document.id}`}
              course={id}
              operation={job.id}
              document={document}
            />
          ))}
          {job.state === "ready" &&
            (current ? (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={approved}
                    disabled={busy}
                    onChange={(event) => setApproved(event.target.checked)}
                  />{" "}
                  {t("aiApproveImport")}
                </label>
                <AdminButton
                  label={t("aiReplaceDraft")}
                  disabled={busy || !approved}
                  onPress={() => void apply()}
                  testID="ai-import-apply"
                />
                {currentLesson !== undefined && (
                  <AdminButton
                    label={t("aiReplaceLesson")}
                    disabled={busy || !approved}
                    secondary
                    onPress={() => void apply(currentLesson)}
                  />
                )}
              </>
            ) : (
              <AppText>{t("aiImportStale")}</AppText>
            ))}
        </View>
      )}
    </AdminPanel>
  );
}

function ReviewDocument({
  course,
  operation,
  document,
}: {
  course: string;
  operation: string;
  document: Document;
}) {
  const { t, formatNumber } = useI18n();
  const [open, setOpen] = useState(false);
  const [after, setAfter] = useState(0);
  const query = useQuery({
    queryKey: ["pdf-pages", operation, document.id, after, document.processed],
    queryFn: ({ signal }) =>
      readPdfPages(course, operation, document.id, after, signal),
    enabled: open && !document.pages && !!document.processed,
    gcTime: 0,
  });
  const pages = document.pages ?? query.data?.pages ?? [];
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>
        {document.name} ·{" "}
        {t(
          document.state === "working"
            ? "aiPageProgress"
            : document.state === "ready"
              ? "aiDocumentReady"
              : document.state === "review"
                ? "aiDocumentReview"
                : "aiDocumentFailed",
          {
            processed: formatNumber(document.processed ?? 0),
            total: formatNumber(document.pageCount ?? 0),
          },
        )}
      </summary>
      <AppText>{document.id}</AppText>
      <AppText>
        {t("aiPageTotals", {
          total: formatNumber(document.pageCount ?? pages.length),
          review: formatNumber(document.review ?? 0),
          excluded: formatNumber(document.excluded ?? 0),
        })}
      </AppText>
      <ErrorNotice
        code={document.code ?? (query.error ? errorCode(query.error) : null)}
      />
      {pages.map((page) => (
        <ReviewPage key={page.page} page={page} />
      ))}
      {!!after && (
        <AdminButton
          small
          secondary
          label={t("aiFirstPages")}
          onPress={() => setAfter(0)}
        />
      )}
      {query.data?.nextAfter != null && (
        <AdminButton
          small
          secondary
          label={t("aiNextPages")}
          onPress={() => setAfter(query.data!.nextAfter!)}
        />
      )}
    </details>
  );
}

function ReviewPage({ page }: { page: PdfPage }) {
  const { t, formatNumber } = useI18n();
  return (
    <View style={tw`gap-1 border-b border-slate-200 py-2`}>
      <AppText style={tw`font-semibold`}>
        {t("aiSourcePage", {
          page: formatNumber(page.page),
          method: t(
            page.parts?.length
              ? "aiVision"
              : page.method === "text"
                ? "aiOcrText"
                : page.method === "mixed"
                  ? "aiOcrMixed"
                  : "aiOcrScan",
          ),
        })}{" "}
        {page.state === "excluded"
          ? t("aiPageExcluded")
          : page.warning
            ? t("aiSourceWarnings")
            : ""}
      </AppText>
      {page.warning && <ErrorNotice code={page.warning} />}
      <AppText>{page.text}</AppText>
      {page.parts?.map((part) =>
        part.concepts ? (
          <AppText key={part.part}>{part.concepts}</AppText>
        ) : null,
      )}
    </View>
  );
}
