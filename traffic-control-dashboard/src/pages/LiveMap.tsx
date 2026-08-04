import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { renderToStaticMarkup } from 'react-dom/server'
import { Ambulance as AmbulanceIcon, Hospital, TrafficCone } from 'lucide-react'
import { useTrafficData } from '../context/TrafficDataContext'
import { Badge } from '../components/common/Badge'
import type { Junction } from '../services/mockTrafficData'

function makeIcon(cls: string, Icon: React.ComponentType<{ size: number }>) {
  return L.divIcon({
    html: renderToStaticMarkup(<div className={`traffic-marker ${cls}`}><Icon size={16} /></div>),
    className: '', iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18],
  })
}
const amIcon = makeIcon('traffic-marker--ambulance', AmbulanceIcon)
const hosIcon = makeIcon('traffic-marker--hospital', Hospital)
const jIcon = (s: Junction['state']) =>
  makeIcon(s === 'GREEN' ? 'traffic-marker--junction-green' : s === 'RED' ? 'traffic-marker--junction-red' : 'traffic-marker--junction-orange', TrafficCone)

export function LiveMap() {
  const { ambulance, junctions, hospitals, route, trafficDensity } = useTrafficData()
  const densityColor = (d: number) => d > 60 ? '#EF4444' : d > 35 ? '#F59E0B' : '#22C55E'

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-[#F8FAFC]">Live Traffic Map</h2>
        <Badge tone="green">🟢 Live</Badge>
      </div>
      <div className="relative h-[calc(100vh-12rem)] min-h-96 overflow-hidden rounded-xl border border-slate-700/60 shadow-xl">
        <MapContainer center={[12.9735, 77.598]} zoom={15} className="h-full w-full">
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='© OpenStreetMap' />
          {trafficDensity.map((seg) => (
            <Polyline key={seg.id} positions={[seg.from, seg.to]}
              pathOptions={{ color: densityColor(seg.density), weight: 6, opacity: 0.6 }} />
          ))}
          <Polyline positions={route} pathOptions={{ color: '#22C55E', weight: 4, opacity: 0.9, dashArray: '8 5' }} />
          {junctions.map((j) => (
            <Marker key={j.id} position={j.position} icon={jIcon(j.state)}>
              <Popup><div className="p-2 text-sm"><p className="font-bold">{j.name}</p><p>State: {j.state}</p><p>Queue: {j.queue} vehicles</p><p>Timing: {j.timing}</p></div></Popup>
            </Marker>
          ))}
          {hospitals.map((h) => (
            <Marker key={h.name} position={h.position} icon={hosIcon}>
              <Popup><div className="p-2 text-sm"><p className="font-bold">🏥 {h.name}</p><p className="text-[#22C55E]">{h.capacity}</p></div></Popup>
            </Marker>
          ))}
          <Marker position={ambulance.position} icon={amIcon}>
            <Popup>
              <div className="p-2 text-sm space-y-1">
                <p className="font-bold text-[#EF4444]">🚑 {ambulance.id}</p>
                <p>Driver: <strong>{ambulance.driver}</strong></p>
                <p>Speed: <strong>{ambulance.speed} km/h</strong></p>
                <p>ETA: <strong>{ambulance.eta}</strong></p>
                <p>Destination: <strong>{ambulance.destination}</strong></p>
                <p>Corridor: <strong>{ambulance.corridor}</strong></p>
              </div>
            </Popup>
          </Marker>
        </MapContainer>
        {/* Legend */}
        <div className="absolute bottom-4 left-4 z-[1000] rounded-lg border border-slate-700/70 bg-[#0F172A]/90 p-3 text-xs text-slate-300 backdrop-blur space-y-1.5">
          <p className="font-semibold uppercase mb-2 text-slate-400">Legend</p>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />Ambulance</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#3B82F6]" />Hospital</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" />Green signal</div>
          <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />Red signal</div>
          <div className="border-t border-slate-700 pt-1.5">
            <div className="flex items-center gap-2"><span className="h-1 w-5 rounded bg-[#22C55E]" />Low density</div>
            <div className="flex items-center gap-2"><span className="h-1 w-5 rounded bg-[#F59E0B]" />Med density</div>
            <div className="flex items-center gap-2"><span className="h-1 w-5 rounded bg-[#EF4444]" />High density</div>
          </div>
        </div>
      </div>
    </div>
  )
}
