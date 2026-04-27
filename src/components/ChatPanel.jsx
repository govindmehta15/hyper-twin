import { useState, useRef, useEffect } from 'react'
import { useWorldStore } from '../store/worldStore'
import { sendChat, sendEmote, createRoom, joinRoom, leaveRoom, requestMic, grantMic, sendRoomChat } from '../hooks/useMultiplayer'
import { useGroupRTC } from '../hooks/useGroupRTC'
import { AudioFX } from '../utils/AudioFX'
import GroupCallAudio from './GroupCallAudio'
import './ChatPanel.css'

const EMOTES = [
  { id: 'wave', icon: '👋', label: 'Wave' },
  { id: 'dance', icon: '💃', label: 'Dance' },
  { id: 'think', icon: '🤔', label: 'Think' },
  { id: 'cheer', icon: '🎉', label: 'Cheer' },
  { id: 'idle', icon: '😶', label: 'Idle' },
]

export default function ChatPanel() {
  const { messages, roomMessages, self, players, rooms, activeRoom } = useWorldStore()
  const { activateMic, localStream } = useGroupRTC()
  const [text, setText] = useState('')
  const [chatMode, setChatMode] = useState('global')  // 'global' | 'proximity' | 'group'
  const [showEmotes, setShowEmotes] = useState(false)
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    
    // Play sound if the last message is not from us
    const msgs = chatMode === 'group' ? roomMessages : messages
    if (msgs.length > 0) {
      const lastMsg = msgs[msgs.length - 1]
      if (self && lastMsg.playerId !== self.id) {
        AudioFX.playMessageBlip()
      }
    }
  }, [messages.length, roomMessages.length, chatMode])

  const send = () => {
    const t = text.trim()
    if (!t) return
    if (chatMode === 'group' && activeRoom) {
      sendRoomChat(activeRoom, t)
    } else {
      sendChat(t, chatMode)
    }
    setText('')
  }

  const currentRoom = activeRoom ? rooms.find(r => r.id === activeRoom) : null
  const displayMsgs = chatMode === 'group' ? roomMessages : messages

  return (
    <div className="chat-panel">
      <GroupCallAudio />
      <div className="chat-header">
        <div className="panel-title">Live Chat</div>
        <div className="chat-mode-tabs" style={{ display: 'flex', gap: 4 }}>
          <button className={chatMode === 'global' ? 'active' : ''} onClick={() => setChatMode('global')}>🌍 Global</button>
          <button className={chatMode === 'proximity' ? 'active' : ''} onClick={() => setChatMode('proximity')}>📡 Nearby</button>
          <button className={chatMode === 'group' ? 'active' : ''} onClick={() => setChatMode('group')}>👥 Group</button>
        </div>
      </div>

      {chatMode === 'group' && (
        <div className="group-call-header" style={{ padding: '8px', borderBottom: '1px solid #333', background: '#080811' }}>
          {!currentRoom ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button onClick={() => createRoom()} style={{ background: '#39ff14', color: '#000', padding: '6px', borderRadius: 4, fontWeight: 'bold' }}>
                🔴 Start Group Call
              </button>
              {rooms.length > 0 && <div style={{ fontSize: 12, color: '#aaa', marginTop: 4 }}>Active Calls:</div>}
              {rooms.map(r => (
                <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#111', padding: 6, borderRadius: 4 }}>
                  <span style={{ color: r.hostColor }}>{r.hostName}'s Room ({r.members.length}👥)</span>
                  <button onClick={() => joinRoom(r.id)} style={{ background: '#00e5ff', color: '#000', padding: '2px 8px', borderRadius: 4 }}>Join</button>
                </div>
              ))}
              {rooms.length === 0 && <div style={{ fontSize: 12, color: '#666', textAlign: 'center' }}>No active group calls.</div>}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 'bold', color: currentRoom.hostColor }}>{currentRoom.hostName}'s Group Call</span>
                <button onClick={() => leaveRoom(activeRoom)} style={{ background: '#f44336', color: '#fff', padding: '2px 8px', borderRadius: 4 }}>Leave</button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {currentRoom.members.map(mid => {
                  const p = players[mid] || (mid === self?.id ? self : null)
                  const isSpeaker = currentRoom.speakers.includes(mid)
                  const isSelf = mid === self?.id
                  return (
                    <div key={mid} style={{ background: '#222', padding: '2px 6px', borderRadius: 4, fontSize: 11, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ color: p?.color }}>{p?.name?.split(' ')[0] || 'Unknown'}</span>
                      {isSpeaker ? <span title="Speaker">🎙️</span> : <span title="Listener">🔇</span>}
                      {currentRoom.hostId === self?.id && !isSpeaker && (
                        <button onClick={() => grantMic(activeRoom, mid)} style={{ background: '#39ff14', color: '#000', border: 'none', padding: '0 4px', fontSize: 10, borderRadius: 2, cursor: 'pointer' }}>Approve</button>
                      )}
                    </div>
                  )
                })}
              </div>
              {!currentRoom.speakers.includes(self?.id) && (
                <button onClick={() => requestMic(activeRoom)} style={{ background: '#ff9800', color: '#000', padding: '4px', borderRadius: 4, fontSize: 12, marginTop: 4 }}>
                  ✋ Request to Speak
                </button>
              )}
              {currentRoom.speakers.includes(self?.id) && !localStream && (
                <button onClick={activateMic} style={{ background: '#39ff14', color: '#000', padding: '4px', borderRadius: 4, fontSize: 12, marginTop: 4 }}>
                  ▶️ Enable Microphone
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="chat-messages" style={{ height: chatMode === 'group' ? 'calc(100% - 180px)' : 'calc(100% - 100px)' }}>
        {displayMsgs.map((msg) => (
          <div key={msg.id} className={`chat-msg ${self && msg.playerId === self.id ? 'chat-msg-self' : ''}`}>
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

      {showEmotes && (
        <div className="emote-row">
          {EMOTES.map(e => (
            <button key={e.id} className="emote-btn" title={e.label} onClick={() => { sendEmote(e.id); setShowEmotes(false) }}>{e.icon}</button>
          ))}
        </div>
      )}

      <div className="chat-input-row">
        <button className="emote-toggle" onClick={() => setShowEmotes(v => !v)} title="Emotes">😊</button>
        <input
          className="chat-input"
          placeholder={chatMode === 'group' ? (activeRoom ? 'Message group...' : 'Join a group to chat') : 'Message the world...'}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          maxLength={200}
          disabled={chatMode === 'group' && !activeRoom}
        />
        <button className="chat-send" onClick={send} disabled={!text.trim() || (chatMode === 'group' && !activeRoom)}>➤</button>
      </div>
    </div>
  )
}
