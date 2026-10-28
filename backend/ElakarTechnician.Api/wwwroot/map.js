/* Leaflet map shared by web iframe and the native WebView. */
// This small page is embedded by both the web iframe and native WebView.
// URL parameters provide the initial view and language; user selections travel
// back as a JSON message instead of being saved directly by the map.
(async function () {
  const params = new URLSearchParams(location.search);
  const bn = params.get('language') === 'bn';
  document.documentElement.lang = bn ? 'bn' : 'en';
  const fullScreen = params.get('layout') === 'fullscreen';
  if (fullScreen) {
    document.documentElement.classList.add('fullscreen');
    const inset = Math.min(100, Math.max(0, Number(params.get('bottomInset')) || 0));
    document.documentElement.style.setProperty('--map-bottom', Math.max(88, inset + 72) + 'px');
  }
  // Default coordinates provide a useful viewport. Creating the initial marker
  // does not emit a selection; the parent waits for a tap/drag or its own GPS/search choice.
  const lat = Number(params.get('latitude') || 23.8103);
  const lon = Number(params.get('longitude') || 90.4125);
  const parentOrigin = params.get('parentOrigin');
  const hint = document.getElementById('hint');
  hint.textContent = bn ? 'মানচিত্রে চাপ দিয়ে অবস্থান বেছে নিন' : 'Tap the map to choose a location';
  const map = L.map('map').setView([lat, lon], params.has('latitude') ? 16 : 12);
  if (fullScreen) map.zoomControl.setPosition('bottomright');
  const marker = L.marker([lat, lon], { draggable: true, icon: L.divIcon({ className: 'pin', iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(map);
  // The circle illustrates the same fixed 500-metre search radius enforced by
  // the backend. It follows the selected marker and does not query provider records.
  const circle = L.circle([lat, lon], { radius: 500, color: '#265f8a', weight: 1, fillOpacity: 0.06 }).addTo(map);
  if (fullScreen) {
    const revealPin = () => {
      // The search panel takes more space than the footer. Keep the selected pin
      // below the viewport midpoint, including after a phone/window resize.
      map.panTo(marker.getLatLng(), { animate: false });
      map.panBy([0, -90], { animate: false });
    };
    revealPin();
    map.on('resize', revealPin);
  }
  // Send the same event shape through the appropriate host bridge. Native
  // uses its WebView API; browser messages target the explicit parent origin. The
  // parent validates the incoming coordinates and owns the actual form/search state.
  function select(point) {
    marker.setLatLng(point);
    circle.setLatLng(point);
    const message = JSON.stringify({ type: 'elakar-location', latitude: point.lat, longitude: point.lng });
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message);
    else if (parentOrigin) window.parent.postMessage(message, parentOrigin);
  }
  map.on('click', e => select(e.latlng));
  marker.on('dragend', () => select(marker.getLatLng()));
  try {
    // Load the configured tile service from this API, while Leaflet itself stays
    // locally hosted. Attribution remains visible when external map tiles are used.
    const response = await fetch('/api/config');
    if (!response.ok) throw new Error('config');
    const config = await response.json();
    L.tileLayer(config.tileUrl, {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
    }).on('tileerror', () => { hint.dataset.error = 'true'; hint.textContent = bn ? 'মানচিত্র লোড হয়নি। আবার চেষ্টা করুন।' : 'Map tiles unavailable. Please try again.'; }).addTo(map);
  } catch {
    hint.dataset.error = 'true';
    hint.textContent = bn ? 'মানচিত্র লোড হয়নি। আবার চেষ্টা করুন।' : 'Map unavailable. Please try again.';
  }
})();
