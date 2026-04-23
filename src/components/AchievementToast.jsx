import { useEffect, useState } from 'react'
import { useWorldStore } from '../store/worldStore'

export default function AchievementToast() {
  const recentAchievement = useWorldStore(s => s.recentAchievement)
  const setRecentAchievement = useWorldStore(s => s.setRecentAchievement)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (recentAchievement) {
      setVisible(true)
      const t = setTimeout(() => {
        setVisible(false)
        setTimeout(() => setRecentAchievement(null), 400)
      }, 4000)
      return () => clearTimeout(t)
    }
  }, [recentAchievement])

  if (!recentAchievement) return null

  return (
    <div style={{
      position: 'fixed',
      top: 70,
      left: '50%',
      transform: `translateX(-50%) translateY(${visible ? 0 : -80}px)`,
      opacity: visible ? 1 : 0,
      transition: 'all 0.4s cubic-bezier(0.34,1.56,0.64,1)',
      zIndex: 9000,
      background: 'rgba(10,14,26,0.97)',
      border: '1px solid rgba(246,173,85,0.5)',
      borderRadius: 10,
      padding: '12px 20px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      boxShadow: '0 0 30px rgba(246,173,85,0.2)',
      minWidth: 280,
    }}>
      <div style={{ fontSize: 28 }}>{recentAchievement.icon || '🎖️'}</div>
      <div>
        <div style={{ fontSize: 10, letterSpacing: 2, color: '#f6ad55', fontWeight: 600 }}>
          ACHIEVEMENT UNLOCKED
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, color: '#e2e8f0', marginTop: 2 }}>
          {recentAchievement.label}
        </div>
        <div style={{ fontSize: 11, color: '#63b3ed' }}>
          +{recentAchievement.xpReward || 0} XP · {recentAchievement.playerName}
        </div>
      </div>
    </div>
  )
}
