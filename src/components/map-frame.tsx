import { API_URL, Point } from "@/lib/api";
import { Linking } from "react-native";
import { WebView } from "react-native-webview";
export type MapFrameProps = { url: string; onLocation: (point: Point) => void };
export function parsePoint(raw: string): Point | null {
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
        if (request.url.startsWith(API_URL + "/map.html")) return true;
        if (request.url === "https://www.openstreetmap.org/copyright")
          void Linking.openURL(request.url);
        return false;
      }}
    />
  );
}
