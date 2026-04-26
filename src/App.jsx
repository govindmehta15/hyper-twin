import { useState, useEffect, useCallback } from 'react'
import { useWorldStore } from './store/worldStore'
import { useMultiplayer, sendMove, apiFetch } from './hooks/useMultiplayer'
import WorldScene from './components/three/WorldScene'
import ChatPanel from './components/ChatPanel'
import SocialFeed from './components/SocialFeed'
import GamePanel from './components/GamePanel'
import LayerControl from './components/LayerControl'
import JoinScreen from './components/JoinScreen'
import AchievementToast from './components/AchievementToast'
import SearchBar from './components/SearchBar'
import LiveStats from './components/LiveStats'
import TimeControl from './components/TimeControl'
import StreetWorld from './components/street/StreetWorld'
import LoadingOverlay from './components/LoadingOverlay'
import MultiplayerHub from './components/MultiplayerHub'
import ChatBotDock from './components/ChatBot'
import VideoCallDock from './components/VideoCall'
import { registerEnterStreet } from './hooks/useAppActions'
import './App.css'

function MultiplayerBridge({ name }) {
  useMultiplayer(name)
  return null
}

function SpeechCleaner() {
  const clear = useWorldStore(s => s.clearExpiredSpeech)
  useEffect(() => { const t = setInterval(clear, 1000); return () => clearInterval(t) }, [clear])
  return null
}

// Fetch weather for current player position
function WeatherFetcher() {
  const self       = useWorldStore(s => s.self)
  const setWeather = useWorldStore(s => s.setWeather)
  const lastFetch  = useState({ lat: null, lng: null })[0]

  useEffect(() => {
    if (!self?.lat || !self?.lng) return
    const lat = parseFloat(self.lat.toFixed(2))
    const lng = parseFloat(self.lng.toFixed(2))
    if (lat === lastFetch.lat && lng === lastFetch.lng) return
    lastFetch.lat = lat; lastFetch.lng = lng
    apiFetch(`/api/weather?lat=${lat}&lng=${lng}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => d && setWeather(d))
      .catch(() => {})
  }, [self?.lat, self?.lng])

  return null
}

export default function App() {
  const [joined,      setJoined]      = useState(false)
  const [playerName,  setPlayerName]  = useState('')
  const [mode,        setMode]        = useState('globe')
  const [streetEntry, setStreetEntry] = useState({ lat: 48.8566, lng: 2.3522 })
  const [activePanel, setActivePanel] = useState('stats')
  const [layers, setLayers] = useState({
    heatmap: true, cities: true, flights: true, earthquakes: true,
    wildfires: true, iss: true, posts: true,
  })

  const self    = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const quakes  = useWorldStore(s => s.quakes)
  const flights = useWorldStore(s => s.flights)
  const wildfires = useWorldStore(s => s.wildfires)
  const iss     = useWorldStore(s => s.iss)
  const timeYear = useWorldStore(s => s.timeYear)
  const NOW_YEAR = new Date().getFullYear()

  const handleJoin   = useCallback((name) => { setPlayerName(name); setJoined(true) }, [])
  const toggleLayer  = useCallback((key) => setLayers(p => ({ ...p, [key]: !p[key] })), [])
  const enterStreet  = useCallback((lat, lng) => {
    setStreetEntry({ lat, lng }); setMode('street'); sendMove(lat, lng, 'walking')
  }, [])
  // Register so ChatBot and MultiplayerHub can trigger navigation without prop drilling
  useEffect(() => { registerEnterStreet(enterStreet) }, [enterStreet])
  const exitStreet   = useCallback(() => setMode('globe'), [])

  if (!joined) return <JoinScreen onJoin={handleJoin} />

  const playerCount = Object.keys(players).length + 1

  return (
    <div className="app">
      <LoadingOverlay />
      {joined && <MultiplayerBridge name={playerName} />}
      <SpeechCleaner />
      <WeatherFetcher />
      <AchievementToast />
      {/* Floating multiplayer hub — visible in both globe and street modes */}
      {self && <MultiplayerHub />}
      {/* Multiple chatbot windows — rendered on top of everything */}
      <ChatBotDock />
      {/* Voice / video call overlay */}
      <VideoCallDock />

      {/* ── Top bar ── */}
      <header className="top-bar">
        <div className="brand">
          <div className="brand-dot" />
          <span className="brand-name">HYPER<span className="brand-accent">TWIN</span></span>
          <span className="brand-sub">Digital Earth · Live</span>
        </div>

        <SearchBar onFlyTo={enterStreet} />

        <div className="top-meta">
          <div className="meta-chip">
            <span className="meta-dot" style={{ background:'#68d391' }}/>
            <span>{playerCount} online</span>
          </div>
          <div className="meta-chip">
            <span className="meta-dot" style={{ background:'#fc8181' }}/>
            <span>{quakes.length} quakes</span>
          </div>
          <div className="meta-chip">
            <span className="meta-dot" style={{ background:'#63b3ed' }}/>
            <span>{flights.length} flights</span>
          </div>
          <div className="meta-chip">
            <span className="meta-dot" style={{ background:'#ff6600' }}/>
            <span>{wildfires?.length || 0} fires</span>
          </div>
          {iss && (
            <div className="meta-chip" title={`ISS: ${iss.lat?.toFixed(1)}°, ${iss.lng?.toFixed(1)}°`}>
              <span className="meta-dot" style={{ background:'#f6ad55' }}/>
              <span>ISS live</span>
            </div>
          )}
        </div>

        <div className="mode-toggle">
          <button className={`mode-btn ${mode==='globe'?'active':''}`} onClick={exitStreet}>🌍 Globe</button>
          <button className={`mode-btn ${mode==='street'?'active':''}`} onClick={() => enterStreet(self?.lat??48.8566, self?.lng??2.3522)}>🚶 Street</button>
        </div>

        <div className="top-right">
          <LiveClock />
          {timeYear !== NOW_YEAR && (
            <div className="future-badge-bar">⏱ {timeYear}</div>
          )}
          <div className="live-badge"><span className="pulse-dot"/>LIVE</div>
        </div>
      </header>

      {/* ── Main layout ── */}
      <div className="main-layout">

        {/* Left panel */}
        <aside className="left-panel">
          <div className="panel-section">
            <div className="panel-title">Your Identity</div>
            {self ? (
              <div className="self-card">
                <div className="self-dot" style={{ background:self.color, boxShadow:`0 0 8px ${self.color}` }}/>
                <div className="self-info">
                  <div className="self-name" style={{ color:self.color }}>{self.name}</div>
                  <div className="self-sub">{self.style} · Lv{self.level||1} · {(self.xp||0).toLocaleString()} XP</div>
                </div>
              </div>
            ) : (
              <div style={{ color:'#475569', fontSize:12 }}>Connecting…</div>
            )}
          </div>

          {/* Time travel */}
          <div className="panel-section">
            <div className="panel-title">Time Travel</div>
            <TimeControl />
          </div>

          {mode === 'globe' && <LayerControl layers={layers} onToggle={toggleLayer} />}

          <div className="panel-section">
            <div className="panel-title">{mode==='street'?'Street Controls':'Controls'}</div>
            <div className="control-hints">
              {mode === 'globe' ? (
                <>
                  <div className="hint">🖱️ Drag to rotate globe</div>
                  <div className="hint">🖱️ Scroll to zoom</div>
                  <div className="hint">🖱️ Click to teleport</div>
                  <div className="hint">🏙️ Double-click → street view</div>
                </>
              ) : (
                <>
                  <div className="hint"><kbd>W A S D</kbd> Walk</div>
                  <div className="hint"><kbd>Shift</kbd> Sprint</div>
                  <div className="hint"><kbd>Mouse</kbd> Look around</div>
                  <div className="hint"><kbd>Esc</kbd> Back to globe</div>
                </>
              )}
            </div>
          </div>

          {mode === 'street' && (
            <div className="panel-section">
              <div className="panel-title">Quick Teleport</div>
              <div className="teleport-list">
                {[
                  { name:'Times Square',  lat:40.7580, lng:-73.9855 },
                  { name:'Eiffel Tower',  lat:48.8584, lng:2.2945   },
                  { name:'Shibuya',       lat:35.6580, lng:139.7016 },
                  { name:'Big Ben',       lat:51.5007, lng:-0.1246  },
                  { name:'Burj Khalifa',  lat:25.1972, lng:55.2744  },
                  { name:'Colosseum',     lat:41.8902, lng:12.4922  },
                  { name:'Sydney Opera',  lat:-33.8568, lng:151.2153},
                  { name:'Copacabana',    lat:-22.9711, lng:-43.1822},
                  { name:'Taj Mahal',     lat:27.1751, lng:78.0421  },
                  { name:'Machu Picchu',  lat:-13.1631, lng:-72.5450},
                ].map(loc => (
                  <button key={loc.name} className="teleport-btn" onClick={() => enterStreet(loc.lat, loc.lng)}>
                    📍 {loc.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Center */}
        <main className="map-area">
          <div style={{ position:'absolute', inset:0, display:mode==='globe'?'block':'none' }}>
            <WorldScene layers={layers} onCityClick={enterStreet} />
          </div>

          {mode === 'street' && (
            <StreetWorld startLat={streetEntry.lat} startLng={streetEntry.lng} onExit={exitStreet} />
          )}

          {mode === 'globe' && (
            <div className="panel-switcher">
              {[['stats','📊 Stats'],['game','🎮 Player'],['chat','💬 Chat'],['feed','🌍 Feed']].map(([k,l]) => (
                <button key={k} className={`panel-switch-btn ${activePanel===k?'active':''}`} onClick={() => setActivePanel(k)}>{l}</button>
              ))}
            </div>
          )}
        </main>

        {/* Right panel */}
        <aside className="right-panel">
          {activePanel === 'stats' && <LiveStats />}
          {activePanel === 'game'  && <GamePanel />}
          {activePanel === 'chat'  && <ChatPanel />}
          {activePanel === 'feed'  && <SocialFeed />}
        </aside>
      </div>
    </div>
  )
}

function LiveClock() {
  const [time, setTime] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t) }, [])
  return (
    <div className="clock">
      <div className="clock-time">{time.toUTCString().slice(17,25)}</div>
      <div className="clock-label">UTC</div>
    </div>
  )
}
