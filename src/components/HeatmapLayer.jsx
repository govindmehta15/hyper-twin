import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'

// Simple canvas-based heatmap without external plugin
export default function HeatmapLayer({ points }) {
  const map = useMap()
  const canvasRef = useRef(null)
  const layerRef = useRef(null)

  useEffect(() => {
    const CanvasHeatmap = L.Layer.extend({
      onAdd(map) {
        this._map = map
        const canvas = document.createElement('canvas')
        canvas.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;'
        canvas.style.zIndex = 200
        map.getPanes().overlayPane.appendChild(canvas)
        this._canvas = canvas
        map.on('moveend zoomend resize', this._redraw, this)
        this._redraw()
      },
      onRemove(map) {
        map.getPanes().overlayPane.removeChild(this._canvas)
        map.off('moveend zoomend resize', this._redraw, this)
      },
      _redraw() {
        const map = this._map
        const canvas = this._canvas
        const size = map.getSize()
        canvas.width = size.x
        canvas.height = size.y

        const topLeft = map.containerPointToLayerPoint([0, 0])
        L.DomUtil.setPosition(canvas, topLeft)

        const ctx = canvas.getContext('2d')
        ctx.clearRect(0, 0, canvas.width, canvas.height)

        const zoom = map.getZoom()
        const baseR = Math.max(20, 80 - zoom * 4)

        points.forEach(([lat, lng, intensity]) => {
          const pt = map.latLngToContainerPoint([lat, lng])
          const r = baseR * (0.5 + intensity * 0.5)
          const grad = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r)
          const alpha = Math.min(0.5, intensity * 0.4)
          grad.addColorStop(0, `rgba(255, 100, 50, ${alpha})`)
          grad.addColorStop(0.4, `rgba(255, 200, 0, ${alpha * 0.6})`)
          grad.addColorStop(1, 'rgba(255, 200, 0, 0)')
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2)
          ctx.fill()
        })
      },
    })

    const layer = new CanvasHeatmap()
    layer._points = points
    layer.addTo(map)
    layerRef.current = layer

    return () => {
      if (layerRef.current) {
        map.removeLayer(layerRef.current)
      }
    }
  }, [map, points])

  return null
}
