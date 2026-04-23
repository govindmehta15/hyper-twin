import { useState, useEffect, useRef } from 'react'
import { WORLD_CITIES } from '../data/cities'

// Simulated real-time flight paths between major airports
const FLIGHT_ROUTES = [
  { from: [40.7128, -74.0060], to: [51.5074, -0.1278], id: 'AA100' },
  { from: [48.8566, 2.3522], to: [35.6762, 139.6503], id: 'AF276' },
  { from: [1.3521, 103.8198], to: [25.2048, 55.2708], id: 'SQ407' },
  { from: [34.0522, -118.2437], to: [35.6762, 139.6503], id: 'UA838' },
  { from: [51.5074, -0.1278], to: [1.3521, 103.8198], id: 'BA015' },
  { from: [39.9042, 116.4074], to: [40.7128, -74.0060], id: 'CA981' },
  { from: [-23.5505, -46.6333], to: [40.4168, -3.7038], id: 'LA8084' },
  { from: [55.7558, 37.6173], to: [28.7041, 77.1025], id: 'SU232' },
  { from: [19.4326, -99.1332], to: [28.7041, 77.1025], id: 'AM490' },
  { from: [13.7563, 100.5018], to: [25.2048, 55.2708], id: 'TG535' },
  { from: [-33.8688, 151.2093], to: [1.3521, 103.8198], id: 'QF01' },
  { from: [52.5200, 13.4050], to: [31.2304, 121.4737], id: 'LH728' },
  { from: [41.0082, 28.9784], to: [40.7128, -74.0060], id: 'TK001' },
  { from: [24.6877, 46.7219], to: [28.7041, 77.1025], id: 'SV780' },
  { from: [37.5665, 126.9780], to: [34.0522, -118.2437], id: 'KE018' },
]

function interpolate(from, to, t) {
  return [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
  ]
}

export function useFlights() {
  const [flights, setFlights] = useState(() =>
    FLIGHT_ROUTES.map((r, i) => ({
      ...r,
      progress: Math.random(),
      speed: 0.0008 + Math.random() * 0.0006,
      altitude: Math.floor(28000 + Math.random() * 12000),
    }))
  )

  useEffect(() => {
    const interval = setInterval(() => {
      setFlights(prev =>
        prev.map(f => {
          const progress = f.progress + f.speed
          return {
            ...f,
            progress: progress > 1 ? 0 : progress,
          }
        })
      )
    }, 100)
    return () => clearInterval(interval)
  }, [])

  return flights.map(f => ({
    ...f,
    position: interpolate(f.from, f.to, f.progress),
  }))
}

// Earthquake data from USGS (simulated realistic data)
const EARTHQUAKE_SEED = [
  { lat: 35.6, lng: 140.1, mag: 3.2, place: 'Near Tokyo, Japan', depth: 42 },
  { lat: 37.8, lng: 141.7, mag: 4.1, place: 'Off coast of Fukushima', depth: 35 },
  { lat: -6.1, lng: 105.4, mag: 3.8, place: 'Sunda Strait, Indonesia', depth: 55 },
  { lat: 38.9, lng: 142.8, mag: 2.9, place: 'Miyagi Prefecture', depth: 20 },
  { lat: 19.4, lng: -155.2, mag: 2.5, place: 'Hawaii, USA', depth: 8 },
  { lat: -17.5, lng: -178.3, mag: 5.1, place: 'Fiji Region', depth: 560 },
  { lat: 13.2, lng: 144.8, mag: 3.7, place: 'Near Guam', depth: 48 },
  { lat: 51.5, lng: -176.9, mag: 4.3, place: 'Aleutian Islands', depth: 30 },
  { lat: -29.2, lng: -71.4, mag: 3.4, place: 'Northern Chile', depth: 65 },
  { lat: 36.1, lng: 29.7, mag: 3.1, place: 'Turkey-Greece border', depth: 12 },
  { lat: 45.5, lng: 26.7, mag: 3.9, place: 'Romania', depth: 95 },
  { lat: -8.7, lng: 119.4, mag: 4.5, place: 'Flores, Indonesia', depth: 22 },
  { lat: 10.5, lng: 126.3, mag: 3.6, place: 'Philippines', depth: 18 },
  { lat: -33.4, lng: -69.8, mag: 3.2, place: 'Argentina-Chile border', depth: 88 },
  { lat: 60.1, lng: -153.2, mag: 2.8, place: 'Alaska, USA', depth: 90 },
]

export function useEarthquakes() {
  const [quakes, setQuakes] = useState(EARTHQUAKE_SEED)

  useEffect(() => {
    // Simulate new earthquakes occasionally
    const interval = setInterval(() => {
      if (Math.random() < 0.15) {
        const newQuake = {
          lat: (Math.random() * 160 - 80),
          lng: (Math.random() * 360 - 180),
          mag: (1.5 + Math.random() * 4).toFixed(1) * 1,
          place: 'Detected seismic activity',
          depth: Math.floor(5 + Math.random() * 200),
          isNew: true,
          id: Date.now(),
        }
        setQuakes(prev => [newQuake, ...prev.slice(0, 19)])
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  return quakes
}

// Real-time global events feed
const EVENT_TEMPLATES = [
  { type: 'flight', icon: '✈', color: '#63b3ed', templates: [
    (f) => `Flight ${f.id} crossing ${getRegion(f.position)}`,
    (f) => `${f.id} at ${f.altitude.toLocaleString()}ft`,
  ]},
  { type: 'seismic', icon: '🌊', color: '#f6ad55', templates: [
    (q) => `M${q.mag} quake — ${q.place}`,
    (q) => `Seismic event depth ${q.depth}km`,
  ]},
  { type: 'city', icon: '🏙', color: '#68d391', templates: [
    (c) => `${c.name}: ${(c.pop / 1e6).toFixed(1)}M residents online`,
    (c) => `Traffic surge detected in ${c.name}`,
    (c) => `High activity: ${c.name}, ${c.country}`,
  ]},
  { type: 'system', icon: '◈', color: '#9f7aea', templates: [
    () => 'Satellite uplink synchronized',
    () => 'OSM tile cache refreshed',
    () => 'Real-time data stream active',
    () => 'Telemetry nodes updated',
  ]},
]

function getRegion([lat, lng]) {
  if (lng > 60 && lng < 150 && lat > 0 && lat < 60) return 'East Asia'
  if (lng > -30 && lng < 60 && lat > 35 && lat < 70) return 'Europe'
  if (lng > -130 && lng < -50 && lat > 20 && lat < 55) return 'North America'
  if (lng > -85 && lng < -30 && lat > -60 && lat < 20) return 'South America'
  if (lng > -20 && lng < 55 && lat > -40 && lat < 40) return 'Africa'
  if (lng > 60 && lng < 150 && lat > -45 && lat < 10) return 'Southeast Asia'
  return 'Open Waters'
}

export function useActivityFeed(flights, quakes) {
  const [events, setEvents] = useState([])
  const flightsRef = useRef(flights)
  const quakesRef = useRef(quakes)

  useEffect(() => { flightsRef.current = flights }, [flights])
  useEffect(() => { quakesRef.current = quakes }, [quakes])

  useEffect(() => {
    const generate = () => {
      const r = Math.random()
      let event
      if (r < 0.4 && flightsRef.current.length) {
        const f = flightsRef.current[Math.floor(Math.random() * flightsRef.current.length)]
        const tmpl = EVENT_TEMPLATES[0]
        event = {
          id: Date.now(),
          type: tmpl.type,
          icon: tmpl.icon,
          color: tmpl.color,
          msg: tmpl.templates[Math.floor(Math.random() * tmpl.templates.length)](f),
          time: new Date(),
        }
      } else if (r < 0.6 && quakesRef.current.length) {
        const q = quakesRef.current[Math.floor(Math.random() * quakesRef.current.length)]
        const tmpl = EVENT_TEMPLATES[1]
        event = {
          id: Date.now(),
          type: tmpl.type,
          icon: tmpl.icon,
          color: tmpl.color,
          msg: tmpl.templates[Math.floor(Math.random() * tmpl.templates.length)](q),
          time: new Date(),
        }
      } else if (r < 0.85) {
        const c = WORLD_CITIES[Math.floor(Math.random() * WORLD_CITIES.length)]
        const tmpl = EVENT_TEMPLATES[2]
        event = {
          id: Date.now(),
          type: tmpl.type,
          icon: tmpl.icon,
          color: tmpl.color,
          msg: tmpl.templates[Math.floor(Math.random() * tmpl.templates.length)](c),
          time: new Date(),
        }
      } else {
        const tmpl = EVENT_TEMPLATES[3]
        event = {
          id: Date.now(),
          type: tmpl.type,
          icon: tmpl.icon,
          color: tmpl.color,
          msg: tmpl.templates[Math.floor(Math.random() * tmpl.templates.length)](),
          time: new Date(),
        }
      }
      setEvents(prev => [event, ...prev.slice(0, 49)])
    }

    const interval = setInterval(generate, 1200)
    generate()
    return () => clearInterval(interval)
  }, [])

  return events
}
