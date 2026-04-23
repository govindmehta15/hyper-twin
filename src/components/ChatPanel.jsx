import { useState, useRef, useEffect } from 'react'
import { useWorldStore } from '../store/worldStore'
import { sendChat, sendEmote } from '../hooks/useMultiplayer'
import './ChatPanel.css'

const EMOTES = [
  { id: 'wave', icon: '👋', label: 'Wave' },
  { id: 'dance', icon: '💃', label: 'Dance' },
  { id: 'think', icon: '🤔', label: 'Think' },
  { id: 'cheer', icon: '🎉', label: 'Cheer' },
  { id: 'idle', icon: '😶', label: 'Idle' },
]

export default function ChatPanel() {
  const messages = useWorldStore(s => s.messages)
  const self = useWorldStore(s => s.self)
  const players = useWorldStore(s => s.players)
  const [text, setText] = useState('')
  const [chatMode, setChatMode] = useState('global')  // 'global' | 'proximity'
  const [showEmotes, setShowEmotes] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length])

  const send = () => {
    const t = text.trim()
    if (!t) return
    sendChat(t, chatMode)
    setText('')
  }

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <div className="panel-title">Live Chat</div>
        <div className="chat-mode-tabs">
          <button className={chatMode === 'global' ? 'active' : ''} onClick={() => setChatMode('global')}>
            🌍 Global
          </button>
          <button className={chatMode === 'proximity' ? 'active' : ''} onClick={() => setChatMode('proximity')}>
            📡 Nearby
          </button>
        </div>
      </div>

      <div className="chat-messages">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`chat-msg ${self && msg.playerId === self.id ? 'chat-msg-self' : ''}`}
          >
            <div className="chat-meta">
              <span className="chat-name" style={{ color: msg.playerColor }}>{msg.playerName}</span>
              {msg.type === 'proximity' && <span className="chat-badge nearby">nearby</span>}
              <span className="chat-time">{new Date(msg.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div className="chat-text">{msg.text}</div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Emotes panel */}
      {showEmotes && (
        <div className="emote-row">
          {EMOTES.map(e => (
            <button key={e.id} className="emote-btn" title={e.label} onClick={() => { sendEmote(e.id); setShowEmotes(false) }}>
              {e.icon}
            </button>
          ))}
        </div>
      )}

      <div className="chat-input-row">
        <button className="emote-toggle" onClick={() => setShowEmotes(v => !v)} title="Emotes">
          😊
        </button>
        <input
          className="chat-input"
          placeholder={chatMode === 'proximity' ? 'Say to nearby players...' : 'Message the world...'}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          maxLength={200}
        />
        <button className="chat-send" onClick={send} disabled={!text.trim()}>
          ➤
        </button>
      </div>
    </div>
  )
}
