import { useState, useEffect } from 'react'
import './HUD.css'

export default function HUD() {
  const [coords, setCoords] = useState({ lat: 0, lng: 0 })
  const [zoom, setZoom] = useState(2)

  useEffect(() => {
    // Listen to mousemove on leaflet container
    const handler = (e) => {
      const leafletMap = document.querySelector('.leaflet-container')
      if (!leafletMap) return
      // We read coords from Leaflet's own data via a custom event from WorldMap
    }
    window.addEventListener('map-coords', (e) => {
      setCoords(e.detail.coords)
      setZoom(e.detail.zoom)
    })
  }, [])

  return (
    <div className="hud">
      <div className="hud-item">
        <span className="hud-label">LAT</span>
        <span className="hud-value">{coords.lat.toFixed(4)}°</span>
      </div>
      <div className="hud-sep" />
      <div className="hud-item">
        <span className="hud-label">LNG</span>
        <span className="hud-value">{coords.lng.toFixed(4)}°</span>
      </div>
      <div className="hud-sep" />
      <div className="hud-item">
        <span className="hud-label">ZOOM</span>
        <span className="hud-value">{zoom}x</span>
      </div>
      <div className="hud-sep" />
      <div className="hud-item">
        <span className="hud-label">PROJECTION</span>
        <span className="hud-value">WGS84</span>
      </div>
      <div className="hud-sep" />
      <div className="hud-item">
        <span className="hud-label">SOURCE</span>
        <span className="hud-value">OpenStreetMap</span>
      </div>
    </div>
  )
}
