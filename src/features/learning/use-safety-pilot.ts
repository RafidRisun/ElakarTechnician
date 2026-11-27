import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useFocusEffect, useIsFocused } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { useProviderSession } from "@/features/auth/provider-session";
import { errorCode } from "@/lib/http/api-error";
import {
  getSafetyPilot,
  startSafetyPilot,
  submitPilotAnswer,
} from "./learning-api";
import { learningKeys } from "./learning-cache";
import { pilotStep } from "./learning-model";

export function useSafetyPilot(providerId: string) {
  const { generation, isCurrentSession } = useProviderSession();
  const client = useQueryClient();
  const focused = useIsFocused();
  const key = learningKeys({ generation, providerId }).safetyPilot;
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getSafetyPilot(signal),
    enabled: focused,
    networkMode: "always",
    gcTime: 0,
  });
  const session = query.data ?? null;
  const step = pilotStep(session);
  const [draft, setDraft] = useState({ id: "", turn: 0, text: "" });
  const turn = session?.turns.length ?? 0;
  const text =
    session && draft.id === session.id && draft.turn === turn ? draft.text : "";
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);

  useFocusEffect(
    useCallback(
      () => () => {
        request.current?.abort();
        request.current = null;
        setBusy(false);
      },
      [],
    ),
  );

  const write = async () => {
    if (
      request.current ||
      !isCurrentSession() ||
      query.isFetching ||
      query.error
    )
      return;
    const answer = text.trim();
    const send = step === "answer" && actionError !== "pilot_exhausted";
    if (send && !answer) return;
    const controller = new AbortController();
    request.current = controller;
    const current = () => !controller.signal.aborted && isCurrentSession();
    setBusy(true);
    try {
      const updated =
        send && session
          ? await submitPilotAnswer(session.id, turn, answer, controller.signal)
          : await startSafetyPilot(session, controller.signal, actionError);
      if (!current()) return;
      await client.cancelQueries({ queryKey: key, exact: true });
      if (!current()) return;
      client.setQueryData(key, updated);
      setDraft({ id: "", turn: 0, text: "" });
      setActionError(null);
    } catch (error) {
      if (!current()) return;
      setActionError(errorCode(error));
      // The server may have persisted the answer before generation failed. A
      // read recovers that turn; an unsent draft remains tied to its question.
      await query.refetch();
    } finally {
      if (current()) {
        request.current = null;
        setBusy(false);
      }
    }
  };
  return {
    session,
    step,
    turn,
    text,
    busy,
    locked: busy || query.isFetching || !!query.error,
    error: actionError,
    readError: query.error ? errorCode(query.error) : null,
    loading: query.isPending,
    setText: (value: string) => {
      if (session) setDraft({ id: session.id, turn, text: value });
    },
    reload: () => void query.refetch(),
    write: () => void write(),
  };
}
