import { useState } from 'react'
import { useWorldStore } from '../store/worldStore'
import { createPost, reactToPost, commentOnPost } from '../hooks/useMultiplayer'
import './SocialFeed.css'

const REACTIONS = ['❤️', '🔥', '🌍', '😮', '👏', '🚀']

function PostCard({ post, selfId }) {
  const [expanded, setExpanded] = useState(false)
  const [commentText, setCommentText] = useState('')
  const totalReactions = Object.values(post.reactions || {}).reduce((s, arr) => s + arr.length, 0)
  const ago = formatAgo(post.time)

  const sendComment = () => {
    if (!commentText.trim()) return
    commentOnPost(post.id, commentText)
    setCommentText('')
  }

  return (
    <div className="post-card">
      <div className="post-header">
        <div className="post-author-dot" style={{ background: post.authorColor }} />
        <div>
          <span className="post-author" style={{ color: post.authorColor }}>{post.authorName}</span>
          <span className="post-level">Lv{post.authorLevel || 1}</span>
        </div>
        <span className="post-ago">{ago}</span>
      </div>

      <div className="post-text">{post.text}</div>

      {post.lat && (
        <div className="post-location">
          📍 {post.lat.toFixed(2)}°, {post.lng.toFixed(2)}°
        </div>
      )}

      <div className="post-actions">
        <div className="reaction-row">
          {REACTIONS.map(emoji => {
            const count = (post.reactions?.[emoji] || []).length
            const reacted = (post.reactions?.[emoji] || []).includes(selfId)
            return (
              <button
                key={emoji}
                className={`reaction-btn ${reacted ? 'reacted' : ''}`}
                onClick={() => reactToPost(post.id, emoji)}
              >
                {emoji} {count > 0 && <span>{count}</span>}
              </button>
            )
          })}
        </div>

        <button className="post-expand-btn" onClick={() => setExpanded(v => !v)}>
          💬 {post.comments?.length || 0}
        </button>
      </div>

      {expanded && (
        <div className="post-comments">
          {post.comments?.map(c => (
            <div key={c.id} className="comment">
              <span className="comment-author" style={{ color: c.authorColor }}>{c.authorName}</span>
              <span className="comment-text">{c.text}</span>
            </div>
          ))}
          <div className="comment-input-row">
            <input
              className="comment-input"
              placeholder="Reply..."
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendComment()}
            />
            <button className="comment-send" onClick={sendComment}>↵</button>
          </div>
        </div>
      )}
    </div>
  )
}

function formatAgo(time) {
  const diff = Date.now() - time
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  return `${Math.floor(diff / 3600000)}h ago`
}

export default function SocialFeed() {
  const posts = useWorldStore(s => s.posts)
  const self = useWorldStore(s => s.self)
  const [newText, setNewText] = useState('')
  const [posting, setPosting] = useState(false)

  const submit = () => {
    const t = newText.trim()
    if (!t) return
    createPost(t)
    setNewText('')
    setPosting(false)
  }

  return (
    <div className="social-feed">
      <div className="panel-section">
        <div className="panel-title">World Feed</div>

        {/* Compose */}
        <div className="compose-box">
          {!posting ? (
            <button className="compose-trigger" onClick={() => setPosting(true)}>
              <div className="compose-avatar" style={{ background: self?.color || '#63b3ed' }} />
              What's happening in your world?
            </button>
          ) : (
            <div className="compose-open">
              <textarea
                className="compose-textarea"
                placeholder="Share with the world from your location..."
                value={newText}
                onChange={e => setNewText(e.target.value)}
                maxLength={300}
                autoFocus
                rows={3}
              />
              <div className="compose-actions">
                <span className="compose-count">{newText.length}/300</span>
                <button className="compose-cancel" onClick={() => { setPosting(false); setNewText('') }}>Cancel</button>
                <button className="compose-post" onClick={submit} disabled={!newText.trim()}>
                  🌍 Post
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="posts-list">
        {posts.length === 0 ? (
          <div className="empty-feed">
            <div style={{ fontSize: 32 }}>🌍</div>
            <div>Be the first to post from your location!</div>
          </div>
        ) : (
          posts.map(post => (
            <PostCard key={post.id} post={post} selfId={self?.id} />
          ))
        )}
      </div>
    </div>
  )
}
