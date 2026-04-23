import { useState, useEffect } from 'react'
import { useWorldStore } from '../store/worldStore'
import { unlockAchievement } from '../hooks/useMultiplayer'
import './GamePanel.css'

const ACHIEVEMENTS = [
  { id: 'first_move', label: 'First Steps', desc: 'Move to your first location', icon: '👣', xp: 50 },
  { id: 'explorer_10', label: 'Explorer', desc: 'Visit 10 different regions', icon: '🗺️', xp: 200 },
  { id: 'social_1', label: 'Connected', desc: 'Send your first message', icon: '💬', xp: 25 },
  { id: 'post_1', label: 'Broadcaster', desc: 'Post your first update', icon: '📡', xp: 75 },
  { id: 'react_5', label: 'Empath', desc: 'React to 5 posts', icon: '❤️', xp: 50 },
  { id: 'quake_witness', label: 'Seismologist', desc: 'Be near an earthquake event', icon: '🌊', xp: 100 },
  { id: 'flight_spotter', label: 'Spotter', desc: 'Click on 10 flights', icon: '✈️', xp: 75 },
  { id: 'world_traveler', label: 'World Traveler', desc: 'Visit all 7 continents', icon: '🌍', xp: 500 },
  { id: 'level_5', label: 'Rising Star', desc: 'Reach level 5', icon: '⭐', xp: 150 },
  { id: 'night_owl', label: 'Night Owl', desc: 'Active during midnight UTC', icon: '🦉', xp: 75 },
]

function XPBar({ xp, level }) {
  const xpForLevel = level * level * 100
  const xpForNext = (level + 1) * (level + 1) * 100
  const progress = ((xp - xpForLevel) / (xpForNext - xpForLevel)) * 100
  return (
    <div className="xp-bar-wrap">
      <div className="xp-bar-fill" style={{ width: `${Math.min(100, Math.max(0, progress))}%` }} />
    </div>
  )
}

function OnlinePlayer({ player, isSelf }) {
  return (
    <div className={`online-player ${isSelf ? 'online-player-self' : ''}`}>
      <div className="online-dot" style={{ background: player.color }} />
      <div className="online-info">
        <span className="online-name" style={{ color: player.color }}>{player.name}</span>
        {isSelf && <span className="online-you">YOU</span>}
      </div>
      <div className="online-stats">
        <span className="online-level">Lv{player.level || 1}</span>
        <span className="online-xp">{(player.xp || 0).toLocaleString()} XP</span>
      </div>
    </div>
  )
}

export default function GamePanel() {
  const self = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const recentAchievement = useWorldStore(s => s.recentAchievement)
  const [tab, setTab] = useState('profile')

  const sortedPlayers = Object.values(players).sort((a, b) => (b.xp || 0) - (a.xp || 0))

  // Auto-check night owl achievement
  useEffect(() => {
    if (!self) return
    const h = new Date().getUTCHours()
    if (h === 0 || h === 1 || h === 23) {
      unlockAchievement('night_owl', 'Night Owl', 75)
    }
  }, [self?.id])

  return (
    <div className="game-panel">
      <div className="panel-section">
        <div className="panel-title">Player HQ</div>
      </div>

      <div className="game-tabs">
        {['profile', 'leaderboard', 'achievements'].map(t => (
          <button
            key={t}
            className={`game-tab ${tab === t ? 'active' : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'profile' ? '👤' : t === 'leaderboard' ? '🏆' : '🎖️'}
            {' '}{t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'profile' && self && (
        <div className="profile-view">
          <div className="profile-avatar" style={{ background: self.color, boxShadow: `0 0 20px ${self.color}66` }}>
            <span style={{ fontSize: 32 }}>
              {self.style === 'explorer' ? '🧭' : self.style === 'hacker' ? '💻' : self.style === 'navigator' ? '🗺️' : self.style === 'sentinel' ? '🛡️' : '🏗️'}
            </span>
          </div>
          <div className="profile-name" style={{ color: self.color }}>{self.name}</div>
          <div className="profile-style">{self.style?.toUpperCase()} · LEVEL {self.level || 1}</div>
          <div className="profile-xp">
            <span>{(self.xp || 0).toLocaleString()} XP</span>
            <XPBar xp={self.xp || 0} level={self.level || 1} />
            <span className="xp-next">→ Level {(self.level || 1) + 1}</span>
          </div>
          <div className="profile-location">
            📍 {self.lat?.toFixed(2)}°, {self.lng?.toFixed(2)}°
          </div>
          <div className="profile-stats-row">
            <div className="pstat">
              <div className="pstat-val">{self.achievements?.length || 0}</div>
              <div className="pstat-label">Achievements</div>
            </div>
            <div className="pstat">
              <div className="pstat-val">{Object.values(players).length}</div>
              <div className="pstat-label">Online</div>
            </div>
            <div className="pstat">
              <div className="pstat-val" style={{ color: '#f6ad55' }}>
                {sortedPlayers.findIndex(p => p.id === self.id) + 1}
              </div>
              <div className="pstat-label">Rank</div>
            </div>
          </div>
        </div>
      )}

      {tab === 'leaderboard' && (
        <div className="leaderboard">
          {sortedPlayers.slice(0, 20).map((p, i) => (
            <div key={p.id} className={`lb-row ${self && p.id === self.id ? 'lb-self' : ''}`}>
              <span className="lb-rank" style={{ color: i === 0 ? '#f6ad55' : i === 1 ? '#a0aec0' : i === 2 ? '#c05621' : '#475569' }}>
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`}
              </span>
              <div className="lb-dot" style={{ background: p.color }} />
              <span className="lb-name" style={{ color: p.color }}>{p.name}</span>
              <span className="lb-level">Lv{p.level || 1}</span>
              <span className="lb-xp">{(p.xp || 0).toLocaleString()}</span>
            </div>
          ))}
          {sortedPlayers.length === 0 && (
            <div style={{ color: '#475569', fontSize: 13, textAlign: 'center', padding: 20 }}>
              No players yet — join to rank up!
            </div>
          )}
        </div>
      )}

      {tab === 'achievements' && (
        <div className="achievements-grid">
          {ACHIEVEMENTS.map(a => {
            const unlocked = self?.achievements?.includes(a.id)
            return (
              <div key={a.id} className={`achievement-card ${unlocked ? 'unlocked' : 'locked'}`}>
                <div className="ach-icon">{unlocked ? a.icon : '🔒'}</div>
                <div className="ach-info">
                  <div className="ach-label">{a.label}</div>
                  <div className="ach-desc">{a.desc}</div>
                </div>
                <div className="ach-xp">+{a.xp}</div>
              </div>
            )
          })}
        </div>
      )}

      {/* Online players footer */}
      <div className="online-section">
        <div className="panel-title" style={{ padding: '10px 14px 6px' }}>Online Now · {sortedPlayers.length}</div>
        <div className="online-list">
          {sortedPlayers.map(p => (
            <OnlinePlayer key={p.id} player={p} isSelf={self && p.id === self.id} />
          ))}
        </div>
      </div>
    </div>
  )
}
