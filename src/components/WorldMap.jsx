import { useEffect, useRef, useMemo } from 'react'
import {
  MapContainer, TileLayer, CircleMarker, Polyline,
  Tooltip, useMap, LayerGroup
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { WORLD_CITIES, POPULATION_HEATMAP } from '../data/cities'
import { useFlights, useEarthquakes } from '../hooks/useRealTimeData'
import HeatmapLayer from './HeatmapLayer'

function MapController({ onMapReady }) {
  const map = useMap()
  useEffect(() => {
    onMapReady(map)
    const onMove = (e) => {
      window.dispatchEvent(new CustomEvent('map-coords', {
        detail: { coords: e.latlng, zoom: map.getZoom() }
      }))
    }
    const onZoom = () => {
      window.dispatchEvent(new CustomEvent('map-coords', {
        detail: { coords: map.getCenter(), zoom: map.getZoom() }
      }))
    }
    map.on('mousemove', onMove)
    map.on('zoom', onZoom)
    return () => { map.off('mousemove', onMove); map.off('zoom', onZoom) }
  }, [map, onMapReady])
  return null
}

function FlightLayer({ flights }) {
  return (
    <LayerGroup>
      {flights.map(f => (
        <CircleMarker
          key={f.id}
          center={f.position}
          radius={4}
          pathOptions={{
            color: '#63b3ed',
            fillColor: '#63b3ed',
            fillOpacity: 0.9,
            weight: 1,
          }}
        >
          <Tooltip sticky>
            <div style={{ fontSize: 12, lineHeight: 1.6 }}>
              <strong style={{ color: '#63b3ed' }}>✈ {f.id}</strong><br />
              Alt: {f.altitude.toLocaleString()} ft<br />
              {f.position[0].toFixed(2)}°, {f.position[1].toFixed(2)}°
            </div>
          </Tooltip>
        </CircleMarker>
      ))}
    </LayerGroup>
  )
}

function EarthquakeLayer({ quakes }) {
  return (
    <LayerGroup>
      {quakes.map((q, i) => {
        const r = Math.max(4, q.mag * 3)
        const color = q.mag >= 5 ? '#fc8181' : q.mag >= 4 ? '#f6ad55' : '#faf089'
        return (
          <CircleMarker
            key={q.id || i}
            center={[q.lat, q.lng]}
            radius={r}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity: 0.4,
              weight: 1.5,
            }}
          >
            <Tooltip sticky>
              <div style={{ fontSize: 12, lineHeight: 1.6 }}>
                <strong style={{ color }}>M{q.mag} Earthquake</strong><br />
                {q.place}<br />
                Depth: {q.depth} km
              </div>
            </Tooltip>
          </CircleMarker>
        )
      })}
    </LayerGroup>
  )
}

function CitiesLayer({ cities }) {
  return (
    <LayerGroup>
      {cities.map((c, i) => {
        const r = c.pop > 20e6 ? 8 : c.pop > 10e6 ? 6 : c.pop > 5e6 ? 4 : 3
        return (
          <CircleMarker
            key={i}
            center={[c.lat, c.lng]}
            radius={r}
            pathOptions={{
              color: '#68d391',
              fillColor: '#68d391',
              fillOpacity: 0.7,
              weight: 1,
            }}
          >
            <Tooltip permanent={c.pop > 15e6} direction="top" offset={[0, -4]}>
              <div style={{ fontSize: 12, lineHeight: 1.6 }}>
                <strong style={{ color: '#68d391' }}>{c.name}</strong><br />
                {c.country}<br />
                Pop: {(c.pop / 1e6).toFixed(1)}M
              </div>
            </Tooltip>
          </CircleMarker>
        )
      })}
    </LayerGroup>
  )
}

export default function WorldMap({ layers, onStatsUpdate, onMapReady }) {
  const flights = useFlights()
  const quakes = useEarthquakes()

  useEffect(() => {
    onStatsUpdate({
      activePeople: Math.floor(8.1e9 * (0.3 + 0.05 * Math.sin(Date.now() / 60000))),
      events: quakes.length,
      flights: flights.length,
      cities: WORLD_CITIES.length,
    })
  }, [flights.length, quakes.length, onStatsUpdate])

  return (
    <MapContainer
      center={[20, 0]}
      zoom={2}
      minZoom={2}
      maxZoom={18}
      style={{ height: '100%', width: '100%' }}
      zoomControl={true}
      worldCopyJump={true}
    >
      <MapController onMapReady={onMapReady} />

      {/* Dark OSM tile layer */}
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />

      {/* Population heatmap */}
      {layers.heatmap && (
        <HeatmapLayer points={POPULATION_HEATMAP} />
      )}

      {/* Cities */}
      {layers.cities && <CitiesLayer cities={WORLD_CITIES} />}

      {/* Flights */}
      {layers.flights && <FlightLayer flights={flights} />}

      {/* Earthquakes */}
      {layers.earthquakes && <EarthquakeLayer quakes={quakes} />}
    </MapContainer>
  )
}
