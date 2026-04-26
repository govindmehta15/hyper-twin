import { useState, useRef, useEffect, useCallback } from 'react'
import { useWorldStore } from '../store/worldStore'
import { useChatBotStore } from '../store/chatBotStore'
import { teleportTo } from '../hooks/useAppActions'
import './ChatBot.css'

// ── Haversine ─────────────────────────────────────────────────────────────────
function distKm(lat1, lng1, lat2, lng2) {
  const R    = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a    = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function fmtDist(km) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`
}

// ── Bot brain ─────────────────────────────────────────────────────────────────
function getBotReply(input, self, players, botPlayer) {
  const raw   = input.trim()
  const lower = raw.toLowerCase()
  const all   = Object.values(players).filter(p => p.id !== self?.id)

  // ── help ──────────────────────────────────────────────────────────────────
  if (lower === 'help' || lower === '/help' || lower === '?') {
    return {
      text: [
        '📋 **Available commands:**',
        '• `nearby` — list closest players',
        '• `goto [name]` — teleport to a player',
        '• `players` — all online players',
        '• `location` — your current coordinates',
        '• `distance [name]` — distance to a player',
        '• `random` — jump to random nearby location',
        '• `clear` — clear chat',
      ].join('\n'),
      actions: [],
    }
  }

  // ── location ──────────────────────────────────────────────────────────────
  if (/^(location|where am i|coords?|position|my location)$/.test(lower)) {
    if (!self?.lat) return { text: 'Location not available yet.', actions: [] }
    return {
      text: `📍 **Your location:**\n${Math.abs(self.lat).toFixed(5)}° ${self.lat >= 0 ? 'N' : 'S'},  ${Math.abs(self.lng).toFixed(5)}° ${self.lng >= 0 ? 'E' : 'W'}`,
      actions: [{ label: '🔁 Teleport here again', lat: self.lat, lng: self.lng }],
    }
  }

  // ── nearby ────────────────────────────────────────────────────────────────
  if (/nearby|who.*(near|around|close)|close players/.test(lower)) {
    if (!self?.lat || all.length === 0) {
      return { text: 'No other players online right now. You\'re exploring solo! 🌍', actions: [] }
    }
    const sorted = [...all]
      .map(p => ({ ...p, km: distKm(self.lat, self.lng, p.lat, p.lng) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, 6)

    return {
      text: `👥 **${sorted.length} nearest players:**`,
      actions: sorted.map(p => ({
        label: `📍 ${p.name}  ·  ${fmtDist(p.km)}`,
        lat: p.lat, lng: p.lng,
      })),
    }
  }

  // ── players / online ──────────────────────────────────────────────────────
  if (/^(players|online|who.*(online|here)|list players?)$/.test(lower)) {
    if (all.length === 0) return { text: 'No other players online.', actions: [] }
    return {
      text: `🌐 **${all.length} online:**`,
      actions: all.map(p => ({
        label: `${p.name}  Lv${p.level || 1}`,
        lat: p.lat, lng: p.lng,
      })),
    }
  }

  // ── goto [name] ───────────────────────────────────────────────────────────
  const gotoM = lower.match(/^(?:goto|go to|tp|teleport(?: to)?|travel to|find)\s+(.+)/)
  if (gotoM) {
    const query  = gotoM[1].trim()
    const target = all.find(p => p.name.toLowerCase().includes(query))
    if (!target) {
      return {
        text: `❌ Player "${query}" not found. Type \`players\` to see who's online.`,
        actions: [],
      }
    }
    teleportTo(target.lat, target.lng)
    return {
      text: `🚀 Teleporting to **${target.name}**!\n📍 ${Math.abs(target.lat).toFixed(4)}° ${target.lat >= 0 ? 'N' : 'S'}, ${Math.abs(target.lng).toFixed(4)}° ${target.lng >= 0 ? 'E' : 'W'}`,
      actions: [],
    }
  }

  // ── distance [name] ───────────────────────────────────────────────────────
  const distM = lower.match(/^(?:distance|how far|dist)\s+(.+)/)
  if (distM) {
    const query  = distM[1].trim()
    const target = all.find(p => p.name.toLowerCase().includes(query))
    if (!target) return { text: `Player "${query}" not found.`, actions: [] }
    if (!self?.lat) return { text: 'Your location is not set yet.', actions: [] }
    const km = distKm(self.lat, self.lng, target.lat, target.lng)
    return {
      text: `📏 **${target.name}** is **${fmtDist(km)}** away from you.`,
      actions: [{ label: `📍 Go to ${target.name}`, lat: target.lat, lng: target.lng }],
    }
  }

  // ── random ────────────────────────────────────────────────────────────────
  if (/^(random|surprise me|explore|random location)$/.test(lower)) {
    if (!self?.lat) return { text: 'Location not available yet.', actions: [] }
    const spread = 0.005 + Math.random() * 0.02
    const rLat   = self.lat  + (Math.random() - 0.5) * spread
    const rLng   = self.lng  + (Math.random() - 0.5) * spread
    return {
      text: `🎲 Random nearby spot found!`,
      actions: [{ label: `📍 Go there (${rLat.toFixed(4)}°, ${rLng.toFixed(4)}°)`, lat: rLat, lng: rLng }],
    }
  }

  // ── context: botPlayer is another player (player-specific bot) ────────────
  if (botPlayer) {
    if (/^(hi|hello|hey|sup|what.s up)$/.test(lower)) {
      return {
        text: `👋 Info about **${botPlayer.name}**:\n• Level ${botPlayer.level || 1}\n• ${Math.abs(botPlayer.lat).toFixed(4)}° ${botPlayer.lat >= 0 ? 'N' : 'S'}\n• Action: ${botPlayer.action || 'idle'}`,
        actions: [{ label: `📍 Go to ${botPlayer.name}`, lat: botPlayer.lat, lng: botPlayer.lng }],
      }
    }
  }

  // ── fallback ──────────────────────────────────────────────────────────────
  const fallbacks = [
    'Try `nearby` to find players near you 🗺️',
    'Type `help` to see what I can do!',
    'I can teleport you anywhere — try `goto [name]` 🚀',
    'Want to explore? Type `random` for a surprise! 🎲',
  ]
  return {
    text: fallbacks[Math.floor(Math.random() * fallbacks.length)],
    actions: [],
  }
}

// ── Single ChatBot window ─────────────────────────────────────────────────────

export function ChatBotWindow({ bot, index }) {
  const self    = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const { closeBot, minimizeBot, addMessage } = useChatBotStore()

  const [input, setInput]     = useState('')
  const bottomRef             = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [bot.messages.length])

  const send = useCallback(() => {
    const text = input.trim()
    if (!text) return
    setInput('')

    // Add user message
    addMessage(bot.id, 'user', text)

    // Clear command
    if (text.toLowerCase() === 'clear') {
      useChatBotStore.getState().bots   // no-op; handled below
      setTimeout(() => {
        useChatBotStore.setState(s => ({
          bots: s.bots.map(b =>
            b.id === bot.id ? { ...b, messages: [{ role: 'bot', text: '🔄 Chat cleared!', time: Date.now(), actions: [] }] } : b
          ),
        }))
      }, 100)
      return
    }

    // Get bot reply after short delay (feels natural)
    setTimeout(() => {
      const reply = getBotReply(text, self, players, bot.targetPlayer)
      addMessage(bot.id, 'bot', reply.text, reply.actions)
    }, 280)
  }, [input, bot.id, bot.targetPlayer, self, players])

  // Offset each window so they don't stack perfectly
  const rightOffset = 24 + index * 310

  return (
    <div
      className="cbot-window"
      style={{ right: `${rightOffset}px`, bottom: bot.minimized ? '0' : '24px' }}
    >
      {/* Title bar */}
      <div
        className="cbot-titlebar"
        style={{ borderTopColor: bot.color, background: `${bot.color}18` }}
        onClick={() => minimizeBot(bot.id)}
      >
        <span className="cbot-icon">🤖</span>
        <span className="cbot-title" style={{ color: bot.color }}>{bot.title}</span>
        {bot.targetPlayer && (
          <span className="cbot-sub">· {bot.targetPlayer.name}</span>
        )}
        <div className="cbot-controls">
          <button
            className="cbot-min"
            onClick={e => { e.stopPropagation(); minimizeBot(bot.id) }}
            title={bot.minimized ? 'Expand' : 'Minimize'}
          >
            {bot.minimized ? '▲' : '▼'}
          </button>
          <button
            className="cbot-close"
            onClick={e => { e.stopPropagation(); closeBot(bot.id) }}
            title="Close"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Body */}
      {!bot.minimized && (
        <>
          <div className="cbot-messages">
            {bot.messages.map((msg, i) => (
              <div key={i} className={`cbot-msg cbot-msg-${msg.role}`}>
                <div className="cbot-msg-text">
                  {formatBotText(msg.text)}
                </div>
                {/* Action buttons */}
                {msg.actions?.length > 0 && (
                  <div className="cbot-actions">
                    {msg.actions.map((a, ai) => (
                      <button
                        key={ai}
                        className="cbot-action-btn"
                        style={{ borderColor: `${bot.color}55`, color: bot.color }}
                        onClick={() => {
                          if (a.lat != null) teleportTo(a.lat, a.lng)
                        }}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
                <span className="cbot-time">
                  {new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="cbot-input-row">
            <input
              className="cbot-input"
              placeholder="Ask me anything..."
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && send()}
              style={{ '--focus-color': bot.color }}
            />
            <button
              className="cbot-send"
              onClick={send}
              disabled={!input.trim()}
              style={{ background: `${bot.color}22`, borderColor: `${bot.color}44`, color: bot.color }}
            >
              ▶
            </button>
          </div>
        </>
      )}
    </div>
  )
}

// Simple markdown-like renderer: **bold**, `code`, newlines
function formatBotText(text) {
  if (!text) return null
  return text.split('\n').map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/)
    return (
      <span key={i}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**'))
            return <strong key={j}>{part.slice(2, -2)}</strong>
          if (part.startsWith('`') && part.endsWith('`'))
            return <code key={j} className="cbot-code">{part.slice(1, -1)}</code>
          return part
        })}
        {i < text.split('\n').length - 1 && <br />}
      </span>
    )
  })
}

// ── ChatBotDock — renders all open windows ────────────────────────────────────

export default function ChatBotDock() {
  const bots = useChatBotStore(s => s.bots)
  if (bots.length === 0) return null
  return (
    <>
      {bots.map((bot, index) => (
        <ChatBotWindow key={bot.id} bot={bot} index={index} />
      ))}
    </>
  )
}
