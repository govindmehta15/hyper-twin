import { useState, useEffect, useRef } from 'react'
import { WORLD_CITIES } from '../data/cities'
import './ActivityFeed.css'

const EVENTS = [
  { type: 'flight', icon: '✈', color: '#63b3ed', msgs: [
    'Flight crossing Pacific Ocean',
    'Transatlantic route active',
    'Aircraft entering European airspace',
    'Long-haul flight over Indian Ocean',
    'Approach vectors over Asia-Pacific',
  ]},
  { type: 'seismic', icon: '⚡', color: '#f6ad55', msgs: [
    'Minor tremor detected — Ring of Fire',
    'Seismic activity — Aleutian Islands',
    'Deep earthquake — Tonga Trench',
    'Surface tremor — Mediterranean region',
    'Micro-seismic event — Chile coast',
  ]},
  { type: 'city', icon: '◈', color: '#68d391', msgs: () => {
    const c = WORLD_CITIES[Math.floor(Math.random() * WORLD_CITIES.length)]
    return [
      `High urban density: ${c.name}`,
      `Traffic peak detected: ${c.name}, ${c.country}`,
      `${c.name}: ${(c.pop/1e6).toFixed(1)}M active residents`,
      `Network congestion: ${c.name} metro area`,
    ]
  }},
  { type: 'satellite', icon: '🛰', color: '#9f7aea', msgs: [
    'ISS crossing South America',
    'Starlink pass over North Atlantic',
    'GOES-18 imagery updated',
    'GPS constellation synchronized',
  ]},
  { type: 'system', icon: '◉', color: '#76e4f7', msgs: [
    'OSM tile cache refreshed',
    'Telemetry nodes: all systems nominal',
    'Data stream integrity: 99.8%',
    'Satellite uplink synchronized',
    'Twin mesh update: 847 nodes',
  ]},
  { type: 'weather', icon: '⛅', color: '#b794f4', msgs: [
    'Tropical storm forming — Bay of Bengal',
    'Hurricane season active — Atlantic',
    'Monsoon pattern detected — South Asia',
    'Cold front moving across Central Europe',
    'High pressure system — Pacific Northwest',
  ]},
]

function generateEvent() {
  const group = EVENTS[Math.floor(Math.random() * EVENTS.length)]
  const msgs = typeof group.msgs === 'function' ? group.msgs() : group.msgs
  return {
    id: Date.now() + Math.random(),
    type: group.type,
    icon: group.icon,
    color: group.color,
    msg: msgs[Math.floor(Math.random() * msgs.length)],
    time: new Date(),
  }
}

export default function ActivityFeed() {
  const [events, setEvents] = useState(() => Array.from({ length: 12 }, generateEvent))
  const feedRef = useRef(null)

  useEffect(() => {
    const interval = setInterval(() => {
      setEvents(prev => [generateEvent(), ...prev.slice(0, 79)])
    }, 1500)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="panel-section activity-section">
      <div className="panel-title">
        Activity Feed
        <span className="feed-count">{events.length}</span>
      </div>
      <div className="feed-list" ref={feedRef}>
        {events.map((e, i) => (
          <div
            key={e.id}
            className={`feed-item ${i === 0 ? 'feed-item-new' : ''}`}
            style={{ '--c': e.color }}
          >
            <span className="feed-icon">{e.icon}</span>
            <div className="feed-content">
              <div className="feed-msg">{e.msg}</div>
              <div className="feed-time">{e.time.toLocaleTimeString()}</div>
            </div>
            <div className="feed-dot" />
          </div>
        ))}
      </div>
    </div>
  )
}
