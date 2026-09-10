import { useState } from 'react';
import * as Location from 'expo-location';
import { Linking, Pressable, Text, View } from 'react-native';
import tw from 'twrnc';
import { Button, Field, HeadingText } from './app-ui';
import MapFrame from './map-frame';
import { ErrorNotice, errorCode } from './feedback';
import { useI18n } from '@/context/i18n-context';
import { api, API_URL, Point } from '@/lib/api';

type Place = Point & { name: string };
export default function LocationPicker({ value, onChange }: { value: Point | null; onChange: (point: Point | null) => void }) {
  const { t, language } = useI18n();
  const [center, setCenter] = useState<Point | null>(value ? { latitude: value.latitude, longitude: value.longitude } : null);
  const [selected, setSelected] = useState<Point | null>(value ? { latitude: value.latitude, longitude: value.longitude } : null);
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pick = (point: Point) => { setSelected({ latitude: point.latitude, longitude: point.longitude }); onChange(null); };
  const gps = async () => {
    setBusy(true); setError(null); setNotice(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) { setNotice(t('gpsUnavailable')); return; }
      const position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000)),
      ]);
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      setCenter(point); pick(point);
    } catch { setNotice(t('gpsUnavailable')); }
    finally { setBusy(false); }
  };
  const search = async () => {
    setBusy(true); setError(null); setNotice(null);
    try {
      const results = await api<Place[]>('/geocode?q=' + encodeURIComponent(query.trim()) + '&language=' + language);
      setPlaces(results); if (!results.length) setNotice(t('noPlaces'));
    } catch (e) { setError(errorCode(e)); }
    finally { setBusy(false); }
  };
  const url = API_URL + '/map.html?language=' + language + (center ? '&latitude=' + center.latitude + '&longitude=' + center.longitude : '');
  return <View style={tw`gap-3 my-4`}>
    <HeadingText style={tw`text-xl font-bold`}>{t('locationTitle')}</HeadingText>
    <Text style={tw`text-gray-500 leading-6`}>{t('locationHelp')}</Text>
    <Button label={busy ? t('loading') : t('useGps')} onPress={() => void gps()} variant="secondary" disabled={busy} />
    <Field label={t('searchPlace')} placeholder={t('placeHint')} value={query} onChangeText={setQuery} maxLength={160} onSubmitEditing={() => { if (query.trim().length >= 2 && !busy) void search(); }} />
    <Button label={t('search')} onPress={() => void search()} variant="secondary" disabled={busy || query.trim().length < 2} />
    {places.map((place, index) => <Pressable key={index} accessibilityRole="button" style={tw`border border-gray-200 rounded-xl p-3`}
      onPress={() => { setCenter(place); pick(place); setPlaces([]); }}><Text style={tw`text-gray-800 leading-5`}>{place.name}</Text></Pressable>)}
    <ErrorNotice code={error} />
    {notice && <Text accessibilityRole="alert" style={tw`text-amber-800 bg-amber-50 p-3 rounded-xl leading-6`}>{notice}</Text>}
    <View style={tw`h-80 rounded-2xl overflow-hidden border border-gray-200`}><MapFrame url={url} onLocation={pick} /></View>
    <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright')} style={tw`text-xs text-gray-500`}>{t('mapAttribution')}</Text>
    {selected && <Text style={tw`text-xs text-gray-500`}>{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</Text>}
    <Button label={value ? '✓ ' + t('locationConfirmed') : t('confirmLocation')} onPress={() => { if (selected) onChange(selected); }} disabled={!selected || !!value} />
  </View>;
}
