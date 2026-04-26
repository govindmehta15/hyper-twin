import { useState, useRef, useEffect, useCallback } from 'react'
import { useWorldStore } from '../store/worldStore'
import { sendChat, sendEmote, getSocket } from '../hooks/useMultiplayer'
import { useWebRTC } from '../hooks/useWebRTC'
import { webRTCManager } from '../hooks/useWebRTC'
import { useChatBotStore } from '../store/chatBotStore'
import { teleportTo } from '../hooks/useAppActions'
import { mediaRTCManager, useMediaRTC } from '../hooks/useMediaRTC'
import './MultiplayerHub.css'

// ── Helpers ───────────────────────────────────────────────────────────────────

function haversineKm(lat1, lng1, lat2, lng2) {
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

function fmtCoord(lat, lng) {
  if (lat == null || lng == null) return '—'
  const latStr = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`
  const lngStr = `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`
  return `${latStr}  ${lngStr}`
}

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

// P2P connection status badge
function PeerDot({ state }) {
  const MAP = {
    connected:    { color: '#39ff14', label: 'P2P',        icon: '●' },
    connecting:   { color: '#f6ad55', label: 'Connecting', icon: '◌' },
    disconnected: { color: '#fc8181', label: 'Relay',      icon: '○' },
    none:         { color: '#4a5568', label: 'Relay',      icon: '○' },
  }
  const s = MAP[state] || MAP.none
  return (
    <span className="mp-peer-dot" style={{ color: s.color }} title={s.label}>
      {s.icon}
    </span>
  )
}

const EMOTES = [
  { id: 'wave', icon: '👋' }, { id: 'dance', icon: '💃' },
  { id: 'think', icon: '🤔' }, { id: 'cheer', icon: '🎉' },
  { id: 'idle',  icon: '😶' },
]

// ── Main component ────────────────────────────────────────────────────────────

export default function MultiplayerHub() {
  const self    = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const messages = useWorldStore(s => s.messages)

  const { peerStates, dmMessages, sendDM, markRead, totalUnread } = useWebRTC()
  const { calls, startCall } = useMediaRTC(self?.id)
  const openBot = useChatBotStore(s => s.openBot)

  const [open,      setOpen]      = useState(false)
  const [tab,       setTab]       = useState('players')   // 'players' | 'chat' | 'dm'
  const [dmTarget,  setDmTarget]  = useState(null)        // player object
  const [chatText,  setChatText]  = useState('')
  const [dmText,    setDmText]    = useState('')
  const [chatMode,  setChatMode]  = useState('global')
  const [showEmotes, setShowEmotes] = useState(false)
  const [dmUnread,  setDmUnread]  = useState({})          // { peerId: count }

  const chatBottomRef = useRef(null)
  const dmBottomRef   = useRef(null)

  // Scroll chat to bottom on new messages
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  // Scroll DM to bottom on new messages
  useEffect(() => {
    if (!dmTarget) return
    dmBottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    if (tab === 'dm') markRead(dmTarget.id)
  }, [dmMessages[dmTarget?.id]?.length, tab])

  // Track per-player unread DM counts
  useEffect(() => {
    const counts = {}
    for (const [pid, msgs] of Object.entries(dmMessages)) {
      counts[pid] = msgs.filter(m => !m.fromSelf && !m.read).length
    }
    setDmUnread(counts)
  }, [dmMessages])

  const playerList = Object.values(players).filter(p => p.id !== self?.id)

  const openDM = (player) => {
    setDmTarget(player)
    setTab('dm')
    markRead(player.id)
  }

  // ── Send global / proximity chat (Socket.io) ──────────────────────────────
  const sendChatMsg = useCallback(() => {
    const t = chatText.trim()
    if (!t) return
    sendChat(t, chatMode)
    setChatText('')
    setShowEmotes(false)
  }, [chatText, chatMode])

  // ── Send DM — WebRTC first, Socket.io relay fallback ─────────────────────
  const sendDMMsg = useCallback(() => {
    const t = dmText.trim()
    if (!t || !dmTarget) return
    const sentP2P = sendDM(dmTarget.id, t)
    if (!sentP2P) {
      // Relay via Socket.io DM as fallback
      sendChat(t, 'dm', dmTarget.id)
      // Add to local DM thread so sender sees it
      // (Socket.io DM is also re-broadcast to sender, so worldStore will pick it up)
    }
    setDmText('')
  }, [dmText, dmTarget, sendDM])

  const globalUnread = totalUnread

  // Filter chat messages for current chat tab (hide DMs — they show in DM tab)
  const chatMessages = messages.filter(m => m.type !== 'dm' || m.playerId === self?.id || m.target === self?.id)

  // DM messages: combine WebRTC P2P + Socket.io DMs for the selected target
  const dmThreadWebRTC = dmTarget ? (dmMessages[dmTarget.id] || []) : []
  const dmThreadSocket = dmTarget
    ? messages.filter(m =>
        m.type === 'dm' &&
        (m.playerId === dmTarget.id || (m.playerId === self?.id && m.target === dmTarget.id))
      ).map(m => ({
        text: m.text,
        time: m.time,
        fromSelf: m.playerId === self?.id,
        source: 'relay',
      }))
    : []

  // Merge and sort by time
  const dmThread = [...dmThreadWebRTC, ...dmThreadSocket].sort((a, b) => a.time - b.time)

  return (
    <div className={`mp-hub ${open ? 'mp-hub--open' : ''}`}>

      {/* ── Toggle button ─────────────────────────────────────────────────── */}
      <button className="mp-toggle" onClick={() => setOpen(v => !v)} title="Multiplayer">
        <span className="mp-toggle-icon">👥</span>
        <span className="mp-toggle-count">{playerList.length + 1}</span>
        {globalUnread > 0 && (
          <span className="mp-unread-badge">{globalUnread > 9 ? '9+' : globalUnread}</span>
        )}
      </button>

      {open && (
        <div className="mp-panel">

          {/* ── Header ──────────────────────────────────────────────────── */}
          <div className="mp-header">
            <span className="mp-title">NETWORK</span>
            <span className="mp-online">
              <span className="mp-pulse" />
              {playerList.length + 1} ONLINE
            </span>
            <button className="mp-close" onClick={() => setOpen(false)}>✕</button>
          </div>

          {/* ── Tabs ────────────────────────────────────────────────────── */}
          <div className="mp-tabs">
            <button
              className={tab === 'players' ? 'active' : ''}
              onClick={() => setTab('players')}
            >
              PLAYERS
            </button>
            <button
              className={tab === 'chat' ? 'active' : ''}
              onClick={() => setTab('chat')}
            >
              CHAT
            </button>
            <button
              className={tab === 'dm' ? 'active' : ''}
              onClick={() => setTab('dm')}
            >
              DM
              {dmTarget && <span className="mp-tab-sub"> · {dmTarget.name.slice(0, 8)}</span>}
              {globalUnread > 0 && <span className="mp-tab-badge">{globalUnread}</span>}
            </button>
          </div>

          {/* ═══════════════════ PLAYERS TAB ════════════════════════════ */}
          {tab === 'players' && (
            <div className="mp-body">
              <div className="mp-players">

                {/* Self row */}
                {self && (
                  <div className="mp-row mp-row-self">
                    <span className="mp-avatar" style={{ background: self.color, boxShadow: `0 0 8px ${self.color}88` }}>
                      {self.name[0].toUpperCase()}
                    </span>
                    <div className="mp-info">
                      <div className="mp-name" style={{ color: self.color }}>
                        {self.name}
                        <span className="mp-you-tag">YOU</span>
                        <span className="mp-lv">Lv {self.level || 1}</span>
                      </div>
                      <div className="mp-coord">{fmtCoord(self.lat, self.lng)}</div>
                      <div className="mp-xp">{(self.xp || 0).toLocaleString()} XP · {self.style}</div>
                    </div>
                  </div>
                )}

                {playerList.length === 0 && (
                  <div className="mp-empty">
                    <div className="mp-empty-icon">🌐</div>
                    <div>No other players online</div>
                    <div className="mp-empty-sub">Share the URL to invite friends</div>
                  </div>
                )}

                {/* Other players */}
                {playerList.map(p => {
                  const km      = self ? haversineKm(self.lat, self.lng, p.lat, p.lng) : 0
                  const pState  = peerStates[p.id] || 'none'
                  const unread  = dmUnread[p.id] || 0
                  return (
                    <div key={p.id} className="mp-row">
                      <span className="mp-avatar" style={{ background: p.color, boxShadow: `0 0 6px ${p.color}66` }}>
                        {p.name[0].toUpperCase()}
                      </span>
                      <div className="mp-info">
                        <div className="mp-name" style={{ color: p.color }}>
                          {p.name}
                          <span className="mp-lv">Lv {p.level || 1}</span>
                          <PeerDot state={pState} />
                        </div>
                        <div className="mp-coord">{fmtCoord(p.lat, p.lng)}</div>
                        <div className="mp-dist">
                          <span className="mp-action-dot" style={{ background: p.action === 'idle' ? '#4a5568' : '#39ff14' }} />
                          {p.action || 'idle'} · {fmtDist(km)} away
                        </div>
                      </div>
                      <div className="mp-actions">
                        <button
                          className="mp-icon-btn mp-icon-voice"
                          onClick={() => calls.has(p.id) ? mediaRTCManager.endCall(p.id) : startCall(p.id, 'voice')}
                          title={calls.has(p.id) ? 'End voice call' : `Voice call ${p.name}`}
                          style={calls.has(p.id) ? { color: '#fc8181' } : {}}
                        >🎤</button>
                        <button
                          className="mp-icon-btn mp-icon-video"
                          onClick={() => calls.has(p.id) ? mediaRTCManager.endCall(p.id) : startCall(p.id, 'video')}
                          title={calls.has(p.id) ? 'End video call' : `Video call ${p.name}`}
                          style={calls.has(p.id) ? { color: '#fc8181' } : {}}
                        >📹</button>
                        <button
                          className="mp-icon-btn mp-icon-goto"
                          onClick={() => teleportTo(p.lat, p.lng)}
                          title={`Go to ${p.name}`}
                        >📍</button>
                        <button
                          className="mp-icon-btn mp-icon-bot"
                          onClick={() => openBot({
                            title: `Bot · ${p.name}`,
                            color: p.color,
                            targetPlayer: p,
                            greeting: `Hi! I'm tracking **${p.name}**.\nThey are ${fmtDist(km)} away.\nClick below to go to their location!`,
                          })}
                          title={`Open bot for ${p.name}`}
                        >🤖</button>
                        <button
                          className="mp-dm-btn"
                          onClick={() => openDM(p)}
                          title={`Message ${p.name}`}
                        >
                          ✉
                          {unread > 0 && <span className="mp-dm-unread">{unread}</span>}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ═══════════════════ CHAT TAB ════════════════════════════════ */}
          {tab === 'chat' && (
            <div className="mp-body mp-body-chat">

              {/* ── Online player strip ────────────────────────────────── */}
              {playerList.length > 0 && (
                <div className="mp-player-strip">
                  <div className="mp-strip-label">ONLINE NOW</div>
                  <div className="mp-strip-scroll">
                    {playerList.map(p => {
                      const pState = peerStates[p.id] || 'none'
                      const km     = self ? haversineKm(self.lat, self.lng, p.lat, p.lng) : 0
                      return (
                        <div key={p.id} className="mp-strip-card">
                          <div className="mp-strip-avatar" style={{ background: p.color }}>
                            {p.name[0].toUpperCase()}
                          </div>
                          <div className="mp-strip-name" style={{ color: p.color }}>{p.name.slice(0, 9)}</div>
                          <div className="mp-strip-dist">{fmtDist(km)}</div>
                          <div className="mp-strip-btns">
                            {/* Connect / P2P button */}
                            <button
                              className={`mp-strip-btn ${pState === 'connected' ? 'mp-strip-btn--active' : ''}`}
                              title={pState === 'connected' ? 'P2P connected' : 'Initiate P2P connection'}
                              onClick={() => {
                                if (pState === 'none' || pState === 'disconnected') {
                                  webRTCManager.connectToPeer(p.id)
                                }
                              }}
                            >
                              {pState === 'connected' ? '◉' : pState === 'connecting' ? '◌' : '⊕'}
                            </button>
                            {/* Voice call */}
                            <button
                              className="mp-strip-btn"
                              title={calls.has(p.id) ? 'End call' : `Voice call ${p.name}`}
                              style={calls.has(p.id) ? { color: '#fc8181' } : {}}
                              onClick={() => calls.has(p.id) ? mediaRTCManager.endCall(p.id) : startCall(p.id, 'voice')}
                            >🎤</button>
                            {/* Video call */}
                            <button
                              className="mp-strip-btn"
                              title={calls.has(p.id) ? 'End call' : `Video call ${p.name}`}
                              style={calls.has(p.id) ? { color: '#fc8181' } : {}}
                              onClick={() => calls.has(p.id) ? mediaRTCManager.endCall(p.id) : startCall(p.id, 'video')}
                            >📹</button>
                            {/* Teleport */}
                            <button
                              className="mp-strip-btn"
                              title={`Go to ${p.name}`}
                              onClick={() => teleportTo(p.lat, p.lng)}
                            >📍</button>
                            {/* Chat bot */}
                            <button
                              className="mp-strip-btn"
                              title={`Open bot for ${p.name}`}
                              onClick={() => openBot({
                                title: `Bot · ${p.name}`,
                                color: p.color,
                                targetPlayer: p,
                                greeting: `Tracking **${p.name}** 📡\n${fmtDist(km)} from you.\nType \`nearby\` or click below!`,
                              })}
                            >🤖</button>
                            {/* DM */}
                            <button
                              className="mp-strip-btn"
                              title={`DM ${p.name}`}
                              onClick={() => openDM(p)}
                            >✉</button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Mode bar */}
              <div className="mp-mode-bar">
                <button
                  className={chatMode === 'global' ? 'active' : ''}
                  onClick={() => setChatMode('global')}
                >
                  🌍 Global
                </button>
                <button
                  className={chatMode === 'proximity' ? 'active' : ''}
                  onClick={() => setChatMode('proximity')}
                >
                  📡 Nearby
                </button>
              </div>

              {/* Messages */}
              <div className="mp-messages">
                {chatMessages.length === 0 && (
                  <div className="mp-empty-chat">No messages yet. Say hello!</div>
                )}
                {chatMessages.map(msg => (
                  <div
                    key={msg.id}
                    className={`mp-msg ${self && msg.playerId === self.id ? 'mp-msg-self' : ''}`}
                  >
                    <div className="mp-msg-meta">
                      <span className="mp-msg-name" style={{ color: msg.playerColor }}>
                        {msg.playerName}
                      </span>
                      {msg.type === 'proximity' && <span className="mp-badge mp-badge-near">nearby</span>}
                      <span className="mp-msg-time">{fmtTime(msg.time)}</span>
                    </div>
                    <div className="mp-msg-text">{msg.text}</div>
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>

              {/* Emote row */}
              {showEmotes && (
                <div className="mp-emotes">
                  {EMOTES.map(e => (
                    <button
                      key={e.id}
                      className="mp-emote"
                      onClick={() => { sendEmote(e.id); setShowEmotes(false) }}
                      title={e.id}
                    >
                      {e.icon}
                    </button>
                  ))}
                </div>
              )}

              {/* Input */}
              <div className="mp-input-row">
                <button className="mp-emote-toggle" onClick={() => setShowEmotes(v => !v)} title="Emotes">😊</button>
                <button
                  className="mp-emote-toggle"
                  title="Open HyperBot assistant"
                  onClick={() => openBot({ title: 'HyperBot', color: '#63b3ed' })}
                >🤖</button>
                <input
                  className="mp-input"
                  placeholder={chatMode === 'proximity' ? 'Message nearby...' : 'Message everyone...'}
                  value={chatText}
                  onChange={e => setChatText(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendChatMsg()}
                  maxLength={200}
                />
                <button className="mp-send" onClick={sendChatMsg} disabled={!chatText.trim()}>▶</button>
              </div>
            </div>
          )}

          {/* ═══════════════════ DM TAB ══════════════════════════════════ */}
          {tab === 'dm' && (
            <div className="mp-body mp-body-chat">
              {!dmTarget ? (
                /* No target selected */
                <div className="mp-dm-pick">
                  <div className="mp-empty-icon">✉</div>
                  <div className="mp-empty">Select a player to message</div>
                  <div className="mp-dm-pick-list">
                    {playerList.length === 0 && (
                      <div className="mp-empty-sub">No other players online</div>
                    )}
                    {playerList.map(p => {
                      const unread = dmUnread[p.id] || 0
                      return (
                        <button
                          key={p.id}
                          className="mp-dm-pick-btn"
                          onClick={() => openDM(p)}
                        >
                          <span className="mp-dot-sm" style={{ background: p.color }} />
                          {p.name}
                          <PeerDot state={peerStates[p.id] || 'none'} />
                          {unread > 0 && <span className="mp-tab-badge">{unread}</span>}
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                /* Conversation view */
                <>
                  {/* DM header */}
                  <div className="mp-dm-header">
                    <span className="mp-dot-sm" style={{ background: dmTarget.color }} />
                    <span className="mp-dm-name" style={{ color: dmTarget.color }}>{dmTarget.name}</span>
                    <PeerDot state={peerStates[dmTarget.id] || 'none'} />
                    <span className="mp-dm-coord">{fmtCoord(dmTarget.lat, dmTarget.lng)}</span>
                    <button
                      className="mp-dm-back"
                      onClick={() => { setDmTarget(null) }}
                      title="Back to list"
                    >
                      ‹ back
                    </button>
                  </div>

                  {/* Messages */}
                  <div className="mp-messages">
                    {dmThread.length === 0 && (
                      <div className="mp-empty-chat">
                        Start a conversation with {dmTarget.name}
                        {(peerStates[dmTarget.id] || 'none') === 'connected'
                          ? ' · P2P connected 🟢'
                          : ' · relayed via server'}
                      </div>
                    )}
                    {dmThread.map((msg, i) => (
                      <div
                        key={i}
                        className={`mp-msg ${msg.fromSelf ? 'mp-msg-self' : ''}`}
                      >
                        <div className="mp-msg-meta">
                          <span
                            className="mp-msg-name"
                            style={{ color: msg.fromSelf ? (self?.color || '#63b3ed') : dmTarget.color }}
                          >
                            {msg.fromSelf ? 'You' : dmTarget.name}
                          </span>
                          {msg.source === 'relay' && <span className="mp-badge mp-badge-relay">relay</span>}
                          <span className="mp-msg-time">{fmtTime(msg.time)}</span>
                        </div>
                        <div className="mp-msg-text">{msg.text}</div>
                      </div>
                    ))}
                    <div ref={dmBottomRef} />
                  </div>

                  {/* Input */}
                  <div className="mp-input-row">
                    <input
                      className="mp-input"
                      placeholder={`Message ${dmTarget.name}...`}
                      value={dmText}
                      onChange={e => setDmText(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && sendDMMsg()}
                      maxLength={200}
                      autoFocus
                    />
                    <button className="mp-send" onClick={sendDMMsg} disabled={!dmText.trim()}>▶</button>
                  </div>
                </>
              )}
            </div>
          )}

        </div>
      )}
    </div>
  )
}
