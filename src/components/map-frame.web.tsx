/**
 * Browser bridge to the same Leaflet page used on phones.
 * Messages must come from both the expected API origin and this specific iframe before their coordinates can update the parent form.
 */
import { API_URL } from "@/lib/api";
import { Point } from "@/domain/location";
import { useEffect, useRef, useSyncExternalStore } from "react";
const subscribe = () => () => {};
const getOrigin = () => window.location.origin;
const getServerOrigin = () => "";
export default function MapFrame({
  url,
  onLocation,
}: {
  url: string;
  onLocation: (point: Point) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  // Static rendering has no window origin. Wait for the browser snapshot before
  // constructing the iframe's explicit parentOrigin return address.
  const origin = useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      // Checking source as well as origin excludes another frame from the same API.
      if (
        event.origin !== new URL(API_URL).origin ||
        event.source !== frame.current?.contentWindow ||
        typeof event.data !== "string"
      )
        return;
      try {
        const data = JSON.parse(event.data);
        if (
          data.type === "elakar-location" &&
          Number.isFinite(data.latitude) &&
          Number.isFinite(data.longitude) &&
          Math.abs(data.latitude) <= 90 &&
          Math.abs(data.longitude) <= 180
        )
          onLocation({ latitude: data.latitude, longitude: data.longitude });
      } catch {}
    };
    window.addEventListener("message", receive);
    // Prevent duplicate coordinate notifications when React remounts the adapter.
    return () => window.removeEventListener("message", receive);
  }, [onLocation]);
  if (!origin) return null;
  return (
    <iframe
      ref={frame}
      title="OpenStreetMap"
      src={url + "&parentOrigin=" + encodeURIComponent(origin)}
      style={{ display: "block", width: "100%", height: "100%", border: 0 }}
    />
  );
}
