import { create } from 'zustand'

let nextId = 1

export const useChatBotStore = create((set, get) => ({
  // Array of open bot windows: { id, title, color, targetPlayer, messages, minimized }
  bots: [],

  openBot(opts = {}) {
    const id = nextId++
    const bot = {
      id,
      title:        opts.title        || 'HyperBot',
      color:        opts.color        || '#63b3ed',
      targetPlayer: opts.targetPlayer || null,   // player object (for player-specific bots)
      messages: [
        {
          role: 'bot',
          text: opts.greeting || `Hi! I'm HyperBot 🤖\nI can help you navigate.\nType **help** to see commands.`,
          time: Date.now(),
        },
      ],
      minimized: false,
    }
    set(s => ({ bots: [...s.bots, bot] }))
    return id
  },

  closeBot(id) {
    set(s => ({ bots: s.bots.filter(b => b.id !== id) }))
  },

  minimizeBot(id, val) {
    set(s => ({
      bots: s.bots.map(b => b.id === id ? { ...b, minimized: val ?? !b.minimized } : b),
    }))
  },

  addMessage(id, role, text, actions = []) {
    set(s => ({
      bots: s.bots.map(b =>
        b.id === id
          ? { ...b, messages: [...b.messages, { role, text, time: Date.now(), actions }] }
          : b
      ),
    }))
  },
}))
