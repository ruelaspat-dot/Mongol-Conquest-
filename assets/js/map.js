// assets/js/map.js
// Interactive map for Mongol Conquest — uses Leaflet and Leaflet.TimeDimension

(function () {
  // Create map
  var map = L.map('map', {
    center: [45, 80], // Central Asia
    zoom: 3
  });

  // Base layer
  var osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  // Prepare empty geojson layer; we'll load data and add it to this layer
  var geoJsonLayer = L.geoJson(null, {
    style: function (feature) {
      var t = feature.properties && feature.properties.type;
      if (t === 'route') return {color: '#b22222', weight: 3, opacity: 0.8};
      if (t === 'campaign') return {color: '#ff8c00', weight: 2, fillOpacity: 0.2};
      if (t === 'battle') return {color: '#000', radius: 6};
      return {color: '#3388ff'};
    },
    pointToLayer: function (feature, latlng) {
      if ((feature.properties && feature.properties.type) === 'battle') {
        return L.circleMarker(latlng, {radius:6, fillColor:'#000', color:'#fff', weight:1, fillOpacity:1});
      }
      return L.marker(latlng);
    },
    onEachFeature: function (feature, layer) {
      var props = feature.properties || {};
      var popup = '<strong>' + (props.name || 'Unknown') + '</strong>';
      if (props.date) popup += '<br/><em>' + props.date + '</em>';
      if (props.description) popup += '<br/>' + props.description;
      if (props.sources) popup += '<br/><small>Sources: ' + props.sources.join(', ') + '</small>';
      layer.bindPopup(popup);
    }
  });

  // TimeDimension layer wrapper
  var tdLayer = L.timeDimension.layer.geoJson(geoJsonLayer, {
    updateTimeDimension: true,
    addlastPoint: false,
    waitForReady: true
  });

  // Controls
  var player = new L.TimeDimension.Player({
    transitionTime: 1000,
    loop: false,
    startOver: true
  }, function(time){
    // time changed
  });

  var timeDimensionControl = new L.Control.TimeDimension({
    player: player,
    position: 'bottomleft',
    timeSlider: true,
    minSpeed: 1,
    speedStep: 1,
    maxSpeed: 10,
    autoPlay: false
  });

  map.addControl(timeDimensionControl);

  // Add the TimeDimension to the map
  tdLayer.addTo(map);

  // Load GeoJSON data
  fetch('data/conquest.geojson')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      // The TimeDimension plugin expects features to have a time or times property.
      // We'll normalize features to include a `properties.times` array of ISO dates.
      data.features.forEach(function (f) {
        var p = f.properties = f.properties || {};
        // Normalize single-date fields
        if (p.date && !p.times) {
          // Accept year-only like "1219" or full ISO
          var d = p.date.toString();
          if (d.length === 4) d = d + '-01-01T00:00:00Z';
          p.times = [d];
        }
        if (p.start && p.end && !p.times) {
          // Create an array with start and end (TimeDimension will treat the first as point)
          var s = p.start.toString();
          var e = p.end.toString();
          if (s.length === 4) s = s + '-01-01T00:00:00Z';
          if (e.length === 4) e = e + '-01-01T00:00:00Z';
          p.times = [s, e];
        }
      });

      geoJsonLayer.addData(data);

      // Refresh the TimeDimension layer to pick up features
      tdLayer._onNewTime();

      // Fit bounds to data
      try {
        map.fitBounds(geoJsonLayer.getBounds(), {padding:[20,20]});
      } catch (e) {
        // ignore
      }
    })
    .catch(function (err) {
      console.error('Failed to load GeoJSON', err);
    });

  // Layer control toggles
  var overlays = {
    'Mongol Features': geoJsonLayer
  };
  L.control.layers({"OpenStreetMap": osm}, overlays).addTo(map);

})();
