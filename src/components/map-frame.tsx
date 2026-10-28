/**
 * Native bridge to the backend-served Leaflet map. A WebView sends selected coordinates as JSON messages; this adapter validates them before notifying the owning feature.
 */
import { API_URL } from "@/lib/api";
import { Point } from "@/domain/location";
import { Linking } from "react-native";
import { WebView } from "react-native-webview";
export type MapFrameProps = { url: string; onLocation: (point: Point) => void };
export function parsePoint(raw: string): Point | null {
  // WebView messages are an external input boundary, even though our own map
  // normally sends them. Ignore malformed JSON, other message types and bad ranges.
  try {
    const data = JSON.parse(raw);
    if (
      data.type === "elakar-location" &&
      Number.isFinite(data.latitude) &&
      Number.isFinite(data.longitude) &&
      Math.abs(data.latitude) <= 90 &&
      Math.abs(data.longitude) <= 180
    )
      return { latitude: data.latitude, longitude: data.longitude };
  } catch {}
  return null;
}
export default function MapFrame({ url, onLocation }: MapFrameProps) {
  return (
    <WebView
      source={{ uri: url }}
      style={{ flex: 1, width: "100%" }}
      originWhitelist={[API_URL]}
      onMessage={(event) => {
        const point = parsePoint(event.nativeEvent.data);
        if (point) onLocation(point);
      }}
      onShouldStartLoadWithRequest={(request) => {
        // Keep navigation inside the map document; attribution opens in the phone's
        // external browser rather than replacing the coordinate-picker WebView.
        if (request.url.startsWith(API_URL + "/map.html")) return true;
        if (request.url === "https://www.openstreetmap.org/copyright")
          void Linking.openURL(request.url);
        return false;
      }}
    />
  );
}
