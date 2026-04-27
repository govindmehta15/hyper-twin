import { create } from 'zustand'

export const useWorldStore = create((set, get) => ({
  // ── Self ──────────────────────────────────────────────────────────────────
  self: null,
  setSelf: (self) => set({ self }),
  updateSelf: (patch) => set(s => ({ self: s.self ? { ...s.self, ...patch } : s.self })),

  // ── Players ───────────────────────────────────────────────────────────────
  players: {},
  setPlayers: (list) => set({ players: Object.fromEntries(list.map(p => [p.id, p])) }),
  upsertPlayer: (p) => set(s => ({ players: { ...s.players, [p.id]: { ...s.players[p.id], ...p } } })),
  removePlayer: (id) => set(s => { const next = { ...s.players }; delete next[id]; return { players: next } }),

  // ── Rooms (Group Calls) ───────────────────────────────────────────────────
  rooms: [],
  setRooms: (rooms) => set({ rooms }),
  activeRoom: null,
  setActiveRoom: (roomId) => set({ activeRoom: roomId }),
  roomMessages: [],
  addRoomMessage: (msg) => set(s => ({ roomMessages: [...s.roomMessages.slice(-199), msg] })),
  clearRoomMessages: () => set({ roomMessages: [] }),

  // ── Chat ──────────────────────────────────────────────────────────────────
  messages: [],
  addMessage: (msg) => set(s => ({ messages: [...s.messages.slice(-199), msg] })),
  setMessages: (msgs) => set({ messages: msgs }),

  // ── Speaking bubbles ──────────────────────────────────────────────────────
  speaking: {},
  setSpeaking: (id, text) => set(s => ({ speaking: { ...s.speaking, [id]: { text, until: Date.now()+4000 } } })),
  clearExpiredSpeech: () => set(s => ({
    speaking: Object.fromEntries(Object.entries(s.speaking).filter(([,v]) => v.until > Date.now()))
  })),

  // ── Real-world live data ──────────────────────────────────────────────────
  quakes:     [],  setQuakes:     (q) => set({ quakes: q }),
  flights:    [],  setFlights:    (f) => set({ flights: f }),
  wildfires:  [],  setWildfires:  (w) => set({ wildfires: w }),

  iss: { lat: 0, lng: 0, alt: 408, speed: 7660 },
  setISS: (d) => set({ iss: d }),

  weather: null,
  setWeather: (w) => set({ weather: w }),

  worldStats: null,
  setWorldStats: (s) => set({ worldStats: s }),

  // ── Social posts ──────────────────────────────────────────────────────────
  posts: [],
  setPosts: (posts) => set({ posts }),
  addPost: (post) => set(s => ({ posts: [post, ...s.posts.slice(0,99)] })),
  updatePost: (post) => set(s => ({ posts: s.posts.map(p => p.id === post.id ? post : p) })),

  // ── Time travel ───────────────────────────────────────────────────────────
  timeYear: new Date().getFullYear(),   // current or future year
  timeSpeed: 1,                          // 1 = normal, >1 = fast-forward
  setTimeYear: (y) => set({ timeYear: y }),
  setTimeSpeed: (s) => set({ timeSpeed: s }),

  // ── UI & Loading ──────────────────────────────────────────────────────────
  loadingStatus: {
    textures: false, // 3D Earth Textures
    data: false,     // Socket World State
    multiplayer: false,
    visuals: false   // Map/GPU readiness
  },
  setLoadingStatus: (key, val) => set(s => ({
    loadingStatus: { ...s.loadingStatus, [key]: val }
  })),

  activePanel: 'stats',
  setActivePanel: (p) => set({ activePanel: p }),
  selectedPlayer: null,
  setSelectedPlayer: (p) => set({ selectedPlayer: p }),
  recentAchievement: null,
  setRecentAchievement: (a) => set({ recentAchievement: a }),
}))
