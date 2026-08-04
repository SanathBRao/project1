import { useState } from 'react'
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { renderToStaticMarkup } from 'react-dom/server'
import { Ambulance, Hospital, TrafficCone } from 'lucide-react'
import { useTrafficData } from '../../context/TrafficDataContext'
import { Panel } from '../common/Panel'
import { Badge } from '../common/Badge'
import type { Junction } from '../../services/mockTrafficData'

function makeIcon(cls: string, Icon: React.ComponentType<{ size: number }>) {
  const html = renderToStaticMarkup(
    <div className={`traffic-marker ${cls}`}>
      <Icon size={16} />
    </div>
  )
  return L.divIcon({ html, className: '', iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18] })
}

const ambulanceIcon = makeIcon('traffic-marker--ambulance', Ambulance)
const hospitalIcon  = makeIcon('traffic-marker--hospital',  Hospital)
function junctionIcon(state: Junction['state']) {
  const cls = state === 'GREEN' ? 'traffic-marker--junction-green' : state === 'ORANGE' ? 'traffic-marker--junction-orange' : 'traffic-marker--junction-red'
  return makeIcon(cls, TrafficCone)
}

function FlyToAmbulance({ position }: { position: [number, number] }) {
  const map = useMap()
  map.setView(position, map.getZoom(), { animate: true })
  return null
}

export function LiveMapPanel() {
  const { ambulance, junctions, hospitals, route, trafficDensity } = useTrafficData()
  const [followed, setFollowed] = useState(true)
  const center: [number, number] = [12.9735, 77.598]

  const densityColor = (d: number) =>
    d > 60 ? '#EF4444' : d > 35 ? '#F59E0B' : '#22C55E'

  return (
    <Panel title="Live Traffic Map" eyebrow="Real-time · Bengaluru"
      action={
        <button onClick={() => setFollowed((v) => !v)}
          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${followed ? 'border-[#22C55E]/40 bg-[#22C55E]/12 text-[#86EFAC]' : 'border-slate-700 bg-slate-800 text-slate-300'}`}>
          {followed ? '📍 Following AMB-102' : 'Follow Ambulance'}
        </button>
      }
      bodyClassName="p-0">
      <div className="relative h-[360px] w-full overflow-hidden rounded-b-lg">
        <MapContainer center={center} zoom={15} className="h-full w-full" zoomControl={false}>
          {followed && <FlyToAmbulance position={ambulance.position} />}
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />

          {/* Traffic density lines */}
          {trafficDensity.map((seg) => (
            <Polyline key={seg.id} positions={[seg.from, seg.to]}
              pathOptions={{ color: densityColor(seg.density), weight: 5, opacity: 0.55 }} />
          ))}

          {/* Green corridor route */}
          <Polyline positions={route}
            pathOptions={{ color: '#22C55E', weight: 3, opacity: 0.85, dashArray: '6 4' }} />

          {/* Junctions */}
          {junctions.map((j) => (
            <Marker key={j.id} position={j.position} icon={junctionIcon(j.state)}>
              <Popup>
                <div className="p-2 text-sm">
                  <p className="font-bold">{j.name}</p>
                  <p>State: <span className={j.state === 'GREEN' ? 'text-[#22C55E]' : 'text-[#EF4444]'}>{j.state}</span></p>
                  <p>Queue: {j.queue} vehicles</p>
                  <p>Timing: {j.timing}</p>
                  <p>Sensor: {j.sensorStatus}</p>
                  <p>Last emergency: {j.lastEmergency}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Hospitals */}
          {hospitals.map((h) => (
            <Marker key={h.name} position={h.position} icon={hospitalIcon}>
              <Popup>
                <div className="p-2 text-sm">
                  <p className="font-bold">🏥 {h.name}</p>
                  <p className="text-[#22C55E]">{h.capacity}</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Ambulance */}
          <Marker position={ambulance.position} icon={ambulanceIcon}>
            <Popup>
              <div className="p-2 text-sm space-y-1">
                <p className="font-bold text-[#EF4444]">🚑 {ambulance.id}</p>
                <p>Driver: <strong>{ambulance.driver}</strong></p>
                <p>Speed: <strong>{ambulance.speed} km/h</strong></p>
                <p>ETA: <strong>{ambulance.eta}</strong></p>
                <p>Destination: <strong>{ambulance.destination}</strong></p>
                <p>Signal: <strong>{ambulance.currentSignal}</strong></p>
                <p>Corridor: <strong>{ambulance.corridor}</strong></p>
                <p>Confidence: <strong>{ambulance.confidence.toFixed(1)}%</strong></p>
              </div>
            </Popup>
          </Marker>
        </MapContainer>

        {/* Legend */}
        <div className="absolute bottom-3 left-3 z-[1000] flex flex-col gap-1 rounded-lg border border-slate-700/70 bg-[#0F172A]/90 px-3 py-2 text-xs text-slate-300 backdrop-blur">
          <div className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-[#22C55E]" />Low density</div>
          <div className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-[#F59E0B]" />Med density</div>
          <div className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-[#EF4444]" />High density</div>
        </div>

        {/* Ambulance status pill */}
        <div className="absolute right-3 top-3 z-[1000] flex items-center gap-2 rounded-full border border-[#EF4444]/40 bg-[#0F172A]/90 px-3 py-1.5 text-xs backdrop-blur">
          <span className="h-2 w-2 animate-pulse rounded-full bg-[#EF4444]" />
          <span className="font-semibold text-[#FCA5A5]">{ambulance.id}</span>
          <Badge tone="orange">{ambulance.speed} km/h</Badge>
        </div>
      </div>
    </Panel>
  )
}
