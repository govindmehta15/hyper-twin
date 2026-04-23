import { useState, useRef } from 'react'
import { WORLD_CITIES } from '../data/cities'
import './SearchBar.css'

export default function SearchBar({ onFlyTo }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [open, setOpen] = useState(false)
  const inputRef = useRef(null)

  const handleChange = (e) => {
    const q = e.target.value
    setQuery(q)
    if (q.length < 2) {
      setResults([])
      setOpen(false)
      return
    }
    const matches = WORLD_CITIES
      .filter(c =>
        c.name.toLowerCase().includes(q.toLowerCase()) ||
        c.country.toLowerCase().includes(q.toLowerCase())
      )
      .slice(0, 6)
    setResults(matches)
    setOpen(matches.length > 0)
  }

  const select = (city) => {
    onFlyTo(city.lat, city.lng, 8)
    setQuery(city.name)
    setOpen(false)
  }

  return (
    <div className="searchbar">
      <div className="searchbar-inner">
        <span className="search-icon">⌕</span>
        <input
          ref={inputRef}
          className="search-input"
          placeholder="Search cities, countries..."
          value={query}
          onChange={handleChange}
          onFocus={() => results.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
        />
        {query && (
          <button className="search-clear" onClick={() => { setQuery(''); setResults([]); setOpen(false) }}>×</button>
        )}
      </div>
      {open && (
        <div className="search-results">
          {results.map((c, i) => (
            <button key={i} className="search-result" onMouseDown={() => select(c)}>
              <span className="result-name">{c.name}</span>
              <span className="result-country">{c.country}</span>
              <span className="result-pop">{(c.pop / 1e6).toFixed(1)}M</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
