import { WebView } from "react-native-webview";
import { StyleSheet, View } from "react-native";

type ListingMapProps = {
  latitude: string | number;
  longitude: string | number;
  height?: number;
  interactive?: boolean;
};

export function ListingMap({
  latitude,
  longitude,
  height,
  interactive = false,
}: ListingMapProps) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  const safeLat = Number.isFinite(lat) ? Math.max(-85, Math.min(85, lat)) : 0;
  const safeLon = Number.isFinite(lon) ? Math.max(-180, Math.min(180, lon)) : 0;
  const span = interactive ? 0.025 : 0.012;
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${safeLon - span}%2C${safeLat - span}%2C${safeLon + span}%2C${safeLat + span}&layer=mapnik&marker=${safeLat}%2C${safeLon}`;
  const controlTop = interactive ? 34 : 68;
  const repositionZoomControls = `
    (function () {
      var pinSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="25" height="41" viewBox="0 0 25 41"><path d="M12.5 0C5.6 0 0 5.6 0 12.5 0 21.9 12.5 41 12.5 41S25 21.9 25 12.5C25 5.6 19.4 0 12.5 0Z" fill="#E53935" stroke="#B71C1C" stroke-width="1"/><circle cx="12.5" cy="12.5" r="4.5" fill="#FFFFFF"/></svg>';
      var redPin = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pinSvg);
      function colorListingPin() {
        document.querySelectorAll('.leaflet-marker-icon').forEach(function (marker) {
          if (marker.dataset.flickmartRedPin === 'true') return;
          marker.src = redPin;
          marker.dataset.flickmartRedPin = 'true';
        });
      }
      var style = document.getElementById('flickmart-map-controls');
      if (!style) {
        style = document.createElement('style');
        style.id = 'flickmart-map-controls';
        style.textContent = '.leaflet-control-zoom { margin-top: ${controlTop}px !important; margin-left: 24px !important; margin-right: 24px !important; }';
        document.head.appendChild(style);
      }
      var controls = document.querySelector('.leaflet-control-zoom');
      if (controls) {
        controls.querySelectorAll('a').forEach(function (button) {
          button.style.width = '44px';
          button.style.height = '44px';
          button.style.lineHeight = '44px';
          button.style.fontSize = '26px';
        });
      }
      colorListingPin();
      var observer = new MutationObserver(colorListingPin);
      observer.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { observer.disconnect(); }, 5000);
    })();
    true;
  `;

  return (
    <View
      style={[
        styles.map,
        height ? { height } : styles.fill,
        !height && styles.fullscreen,
      ]}
    >
      <WebView
        source={{ uri: mapUrl }}
        style={styles.webview}
        scrollEnabled={interactive}
        zoomable={interactive}
        pointerEvents={interactive ? "auto" : "none"}
        javaScriptEnabled
        domStorageEnabled
        injectedJavaScript={repositionZoomControls}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    width: "100%",
    overflow: "hidden",
    borderRadius: 28,
    backgroundColor: "#EEECE6",
  },
  fullscreen: {
    borderRadius: 0,
  },
  fill: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: "transparent",
  },
});
