import './LayerControl.css'

const LAYER_DEFS = [
  { key: 'heatmap',     label: 'Population Heatmap', icon: '🌡️',  color: '#f6ad55' },
  { key: 'cities',      label: 'World Cities',        icon: '🏙️',  color: '#68d391' },
  { key: 'flights',     label: 'Live Flights',         icon: '✈️',  color: '#63b3ed' },
  { key: 'earthquakes', label: 'Seismic Activity',     icon: '⚡',  color: '#fc8181' },
  { key: 'wildfires',   label: 'Active Wildfires',     icon: '🔥',  color: '#ff6600' },
  { key: 'iss',         label: 'ISS Live Position',    icon: '🛸',  color: '#f6ad55' },
  { key: 'posts',       label: 'Player Posts',         icon: '📍',  color: '#b794f4' },
]

export default function LayerControl({ layers, onToggle }) {
  return (
    <div className="panel-section">
      <div className="panel-title">Map Layers</div>
      <div className="layer-list">
        {LAYER_DEFS.map(({ key, label, icon, color }) => (
          <button
            key={key}
            className={`layer-item ${layers[key] ? 'active' : ''}`}
            onClick={() => onToggle(key)}
          >
            <span className="layer-icon">{icon}</span>
            <span className="layer-label">{label}</span>
            <span className="layer-toggle" style={{ '--c': color }} />
          </button>
        ))}
      </div>
    </div>
  )
}
