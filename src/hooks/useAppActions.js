/**
 * Module-level action registry.
 * App.jsx registers enterStreet() here so deeply nested components
 * (ChatBot, MultiplayerHub) can trigger navigation without prop-drilling.
 */

let _enterStreet = null

export function registerEnterStreet(fn) {
  _enterStreet = fn
}

export function teleportTo(lat, lng) {
  if (_enterStreet) _enterStreet(lat, lng)
  else console.warn('[AppActions] enterStreet not registered yet')
}
