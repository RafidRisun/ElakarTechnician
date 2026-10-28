/**
 * Shared map/pin interaction for customer search and provider confirmation.
 * Coordinates are local selection state; callbacks hand the chosen pin to the owning flow.
 */
import { useI18n } from "@/context/i18n-context";
import {
  PlaceSearchRequest,
  usePlaceSuggestions,
} from "@/features/location/use-place-suggestions";
import { API_URL } from "@/lib/api";
import { geocodePlaces } from "./location-api";
import { Point } from "@/domain/location";
import * as Location from "expo-location";
import { ReactNode, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import tw from "twrnc";
import {
  Button,
  colors,
  Field,
  HeadingText,
  AppText as Text,
  AppTextInput as TextInput,
} from "@/components/app-ui";
import { ErrorNotice } from "@/components/feedback";
import { errorCode } from "@/lib/http/api-error";
import MapFrame from "@/components/map-frame";
import InfoIcon from "@/components/info-icon";

type Place = Point & { name: string };
export default function LocationPicker({
  value,
  onChange,
  fullScreen = false,
  continueLabel,
  onContinue,
  panelContent,
  continueDisabled = false,
  selectionHint,
}: {
  value: Point | null;
  onChange: (point: Point | null) => void;
  fullScreen?: boolean;
  continueLabel?: string;
  onContinue?: (point: Point) => void;
  panelContent?: ReactNode;
  continueDisabled?: boolean;
  selectionHint?: string;
}) {
  const { t, language } = useI18n();
  const insets = useSafeAreaInsets();
  // Viewport center and selected pin are separate: opening the default map
  // is not a location choice, and dragging/selecting need not reload the map document.
  const [center, setCenter] = useState<Point | null>(
    value ? { latitude: value.latitude, longitude: value.longitude } : null,
  );
  const [selected, setSelected] = useState<Point | null>(
    value ? { latitude: value.latitude, longitude: value.longitude } : null,
  );
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Only submission creates this request snapshot. Clearing it switches away
  // from the old query so edited text or a new pin cannot display stale suggestions.
  const [placeSearch, setPlaceSearch] = useState<PlaceSearchRequest | null>(
    null,
  );
  const suggestions = usePlaceSuggestions(placeSearch);
  const submitPlaceSearch = () => {
    if (query.trim().length < 3 || busy || suggestions.loading) return;
    setNotice(null);
    setError(null);
    Keyboard.dismiss();
    setPlaceSearch({ query: query.trim(), language });
  };
  // Each GPS attempt gets an identity; typing, choosing another pin or unmounting
  // invalidates that identity so a late permission/position result cannot move the pin back.
  const gpsRequest = useRef(0);
  const selectedPoint = useRef(selected);
  useEffect(
    () => () => {
      gpsRequest.current++;
    },
    [],
  );
  useEffect(() => {
    // A language change reloads the map; restore the most recently adjusted pin.
    setCenter(selectedPoint.current);
  }, [language]);
  const pick = (point: Point) => {
    gpsRequest.current++;
    const next = { latitude: point.latitude, longitude: point.longitude };
    selectedPoint.current = next;
    setSelected(next);
    setBusy(false);
    setNotice(null);
    setError(null);
    setPlaceSearch(null);
    Keyboard.dismiss();
    // Full-screen callers receive selection immediately. Embedded confirmation
    // clears the previously confirmed value until the user presses Confirm again.
    onChange(fullScreen ? next : null);
  };
  const gps = async () => {
    const request = ++gpsRequest.current;
    setBusy(true);
    setError(null);
    setNotice(null);
    setPlaceSearch(null);
    Keyboard.dismiss();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (request !== gpsRequest.current) return;
      if (!permission.granted) {
        setNotice(t("gpsUnavailable"));
        return;
      }
      // A slow device location request must release the UI after 15 seconds. Its
      // underlying promise may still finish, so the request identity also guards every result.
      const position = await Promise.race([
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error("timeout")), 15000);
        }),
      ]);
      if (request !== gpsRequest.current) return;
      const point = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      setCenter(point);
      pick(point);
      setQuery("");
    } catch {
      if (request === gpsRequest.current) setNotice(t("gpsUnavailable"));
    } finally {
      clearTimeout(timeout);
      if (request === gpsRequest.current) setBusy(false);
    }
  };
  // This is the embedded-form search path. Full-screen maps use the submitted
  // suggestion Query above, with a different minimum length and explicit cancellation.
  const search = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const results = await geocodePlaces(query, language);
      setPlaces(results);
      if (!results.length) setNotice(t("noPlaces"));
    } catch (e) {
      setError(errorCode(e));
    } finally {
      setBusy(false);
    }
  };
  // The backend serves the same Leaflet document in an iframe/WebView. Center,
  // language and layout belong in its URL; MapFrame reports selected coordinates back.
  const url =
    API_URL +
    "/map.html?language=" +
    language +
    (center
      ? "&latitude=" + center.latitude + "&longitude=" + center.longitude
      : "") +
    (fullScreen ? "&layout=fullscreen&bottomInset=" + insets.bottom : "");

  if (fullScreen) {
    return (
      <View style={tw`flex-1 bg-gray-100`} testID="location-screen">
        <View style={tw`absolute inset-0`}>
          <MapFrame
            url={url}
            onLocation={(point) => {
              pick(point);
              setQuery("");
            }}
          />
        </View>
        <KeyboardAvoidingView
          pointerEvents="box-none"
          style={tw`flex-1 justify-between`}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          keyboardVerticalOffset={insets.top + 56}
        >
          <ScrollView
            testID="location-search-panel"
            keyboardShouldPersistTaps="handled"
            style={[
              tw`bg-white m-4 shadow-md flex-grow-0`,
              {
                maxHeight: "65%",
                maxWidth: 520,
                marginLeft: Math.max(16, insets.left),
                marginRight: Math.max(16, insets.right),
              },
              Platform.OS === "web" &&
                ({
                  marginLeft: "max(16px, env(safe-area-inset-left, 0px))",
                  marginRight: "max(16px, env(safe-area-inset-right, 0px))",
                } as unknown as ViewStyle),
            ]}
            contentContainerStyle={tw`p-4 gap-3`}
          >
            <HeadingText style={tw`text-2xl font-bold`}>
              {t("selectLocation")}
            </HeadingText>
            <View style={tw`flex-row border border-gray-200 bg-white`}>
              <View style={tw`self-center pl-3`}>
                <InfoIcon name="search" size={18} color={colors.muted} />
              </View>
              <TextInput
                accessibilityLabel={t("searchPlace")}
                placeholder={t("placeHint")}
                placeholderTextColor={colors.muted}
                style={tw`flex-1 min-w-0 h-12 px-3 text-base text-gray-950 bg-white`}
                value={query}
                maxLength={160}
                autoCorrect={false}
                returnKeyType="search"
                onSubmitEditing={submitPlaceSearch}
                onChangeText={(text) => {
                  gpsRequest.current++;
                  setBusy(false);
                  setQuery(text);
                  setPlaceSearch(null);
                  setNotice(null);
                  setError(null);
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("search")}
                accessibilityState={{
                  disabled:
                    query.trim().length < 3 || busy || suggestions.loading,
                }}
                disabled={
                  query.trim().length < 3 || busy || suggestions.loading
                }
                onPress={submitPlaceSearch}
                style={({ pressed }) => [
                  tw`min-h-12 px-4 items-center justify-center`,
                  { backgroundColor: colors.urmi },
                  (query.trim().length < 3 || busy || suggestions.loading) &&
                    tw`opacity-40`,
                  pressed && tw`opacity-75`,
                ]}
              >
                <Text style={tw`text-sm font-semibold text-white`}>
                  {t("search")}
                </Text>
              </Pressable>
            </View>
            <Button
              label={busy ? t("loading") : t("useGps")}
              variant="secondary"
              onPress={() => void gps()}
              disabled={busy}
            />
            {suggestions.loading && (
              <View
                style={tw`flex-row items-center gap-2`}
                accessibilityLiveRegion="polite"
              >
                <ActivityIndicator color={colors.urmi} size="small" />
                <Text style={tw`text-sm text-gray-500`}>
                  {t("searchingPlaces")}
                </Text>
              </View>
            )}
            {suggestions.places.map((place, index) => (
              <Pressable
                key={`${place.latitude}:${place.longitude}:${index}`}
                accessibilityRole="button"
                accessibilityLabel={place.name}
                style={({ pressed }) => [
                  tw`border-t border-gray-100 py-3`,
                  pressed && tw`bg-gray-50`,
                ]}
                onPress={() => {
                  setCenter(place);
                  pick(place);
                  setQuery(place.name);
                }}
              >
                <Text style={tw`text-sm text-gray-800 leading-5`}>
                  {place.name}
                </Text>
              </Pressable>
            ))}
            <ErrorNotice code={suggestions.error} />
            {(notice || suggestions.empty) && (
              <Text
                accessibilityRole="alert"
                style={tw`text-sm text-amber-800 leading-5`}
              >
                {notice || t("noPlaces")}
              </Text>
            )}
            {!suggestions.loading &&
              !suggestions.places.length &&
              !suggestions.error &&
              !notice &&
              !suggestions.empty && (
                <Text
                  accessibilityLiveRegion="polite"
                  style={tw`text-xs text-gray-500 leading-5`}
                >
                  {selected ? (selectionHint ?? t("pinSelected")) : ""}
                </Text>
              )}
            {panelContent}
          </ScrollView>
          <View
            pointerEvents="box-none"
            style={[
              tw`px-4 pt-3`,
              {
                paddingBottom: Math.max(16, insets.bottom),
                paddingLeft: Math.max(16, insets.left),
                paddingRight: Math.max(16, insets.right),
              },
              Platform.OS === "web" &&
                ({
                  paddingBottom: "max(16px, env(safe-area-inset-bottom, 0px))",
                  paddingLeft: "max(16px, env(safe-area-inset-left, 0px))",
                  paddingRight: "max(16px, env(safe-area-inset-right, 0px))",
                } as unknown as ViewStyle),
            ]}
          >
            <Button
              label={continueLabel ?? t("findNearby")}
              disabled={!selected || busy || continueDisabled}
              onPress={() => {
                if (selected && !continueDisabled) {
                  Keyboard.dismiss();
                  onContinue?.(selected);
                }
              }}
            />
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }
  return (
    <View style={tw`gap-3 my-4`}>
      <HeadingText style={tw`text-xl font-bold`}>
        {t("locationTitle")}
      </HeadingText>
      <Text style={tw`text-gray-500 leading-6`}>{t("locationHelp")}</Text>
      <Button
        label={busy ? t("loading") : t("useGps")}
        onPress={() => void gps()}
        variant="secondary"
        disabled={busy}
      />
      <Field
        label={t("searchPlace")}
        icon="search"
        placeholder={t("placeHint")}
        value={query}
        onChangeText={setQuery}
        maxLength={160}
        onSubmitEditing={() => {
          if (query.trim().length >= 2 && !busy) void search();
        }}
      />
      <Button
        label={t("search")}
        onPress={() => void search()}
        variant="secondary"
        disabled={busy || query.trim().length < 2}
      />
      {places.map((place, index) => (
        <Pressable
          key={index}
          accessibilityRole="button"
          style={tw`border border-gray-200 p-3`}
          onPress={() => {
            setCenter(place);
            pick(place);
            setPlaces([]);
          }}
        >
          <Text style={tw`text-gray-800 leading-5`}>{place.name}</Text>
        </Pressable>
      ))}
      <ErrorNotice code={error} />
      {notice && (
        <Text
          accessibilityRole="alert"
          style={tw`text-amber-800 bg-amber-50 p-3 leading-6`}
        >
          {notice}
        </Text>
      )}
      <View style={tw`h-80 overflow-hidden border border-gray-200`}>
        <MapFrame url={url} onLocation={pick} />
      </View>
      <Text
        accessibilityRole="link"
        onPress={() =>
          void Linking.openURL("https://www.openstreetmap.org/copyright")
        }
        style={tw`text-xs text-gray-500`}
      >
        {t("mapAttribution")}
      </Text>
      {selected && (
        <Text style={tw`text-xs text-gray-500`}>
          {selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}
        </Text>
      )}
      <Button
        label={value ? "✓ " + t("locationConfirmed") : t("confirmLocation")}
        onPress={() => {
          if (selected) onChange(selected);
        }}
        disabled={!selected || !!value}
      />
    </View>
  );
}
