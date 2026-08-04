import React from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import { EmergencyMission, CorridorSession } from '../../services/api'

interface DispatchMapProps {
  missions: EmergencyMission[]
  activeCorridors?: CorridorSession[]
  selectedMissionId?: string
  onSelectMission?: (mission: EmergencyMission) => void
  interactive?: boolean
}

// Bengaluru center coordinates
const DEFAULT_CENTER: [number, number] = [12.9716, 77.5946]

// Mock fixed hospital locations for demonstration map markers
const HOSPITALS = [
  { name: 'Victoria Hospital', lat: 12.9634, lng: 77.574, id: 'HOSP-01' },
  { name: 'Fortis Hospital (Richmond Rd)', lat: 12.9622, lng: 77.598, id: 'HOSP-02' },
  { name: 'Manipal Hospital (HAL Rd)', lat: 12.958, lng: 77.641, id: 'HOSP-03' },
]

// Custom Leaflet icons using DivIcon for dark theme
const createDivIcon = (className: string, label: string) => {
  return L.divIcon({
    className: `dispatch-marker ${className}`,
    html: `<span>${label}</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  })
}

const activeAmbIcon = createDivIcon('dispatch-marker--active', '🚑')
const idleAmbIcon = createDivIcon('dispatch-marker--idle', '🚑')
const hospitalIcon = createDivIcon('dispatch-marker--hospital', '🏥')

export const DispatchMap: React.FC<DispatchMapProps> = ({
  missions,
  activeCorridors = [],
  onSelectMission,
}) => {
  // Junction coordinates mapping for corridors
  const JUNCTIONS: Record<string, [number, number]> = {
    J1: [12.9716, 77.5946],
    J2: [12.9750, 77.6000],
    J3: [12.9800, 77.6050],
    J4: [12.9650, 77.5900],
    J5: [12.9600, 77.5850],
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-xl border border-slate-700/60 shadow-xl">
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={13}
        scrollWheelZoom={true}
        style={{ width: '100%', height: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Render Hospitals */}
        {HOSPITALS.map((h) => (
          <Marker key={h.id} position={[h.lat, h.lng]} icon={hospitalIcon}>
            <Popup>
              <div className="p-2 text-xs font-semibold">
                <p className="text-sm font-bold text-sky-400">{h.name}</p>
                <p className="text-slate-300">ER Capacity: 10/12 Available</p>
                <p className="text-slate-400 mt-1">24/7 Trauma Unit</p>
              </div>
            </Popup>
          </Marker>
        ))}

        {/* Render Missions / Ambulances */}
        {missions.map((m) => {
          if (!m.pickup_lat || !m.pickup_lng) return null
          const isPending = m.status === 'pending'
          const isActive = m.status === 'accepted' || m.status === 'en_route' || m.status === 'arrived'

          return (
            <Marker
              key={m.id}
              position={[m.pickup_lat, m.pickup_lng]}
              icon={isActive ? activeAmbIcon : idleAmbIcon}
              eventHandlers={{
                click: () => onSelectMission && onSelectMission(m),
              }}
            >
              <Popup>
                <div className="p-2 text-xs font-semibold">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-1 mb-1">
                    <span className="font-extrabold text-rose-400">{m.mission_code}</span>
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] uppercase text-rose-300">
                      {m.priority}
                    </span>
                  </div>
                  <p className="text-slate-200"><strong>Pickup:</strong> {m.pickup_address || 'Bengaluru City'}</p>
                  <p className="text-slate-300"><strong>Status:</strong> {m.status.toUpperCase()}</p>
                  {m.patient_condition && (
                    <p className="text-slate-400"><strong>Condition:</strong> {m.patient_condition}</p>
                  )}
                </div>
              </Popup>
            </Marker>
          )
        })}

        {/* Render Active Corridors as Polylines */}
        {activeCorridors.map((corridor) => {
          const points = corridor.junction_sequence
            .map((j) => JUNCTIONS[j])
            .filter((p): p is [number, number] => p !== undefined)

          if (points.length < 2) return null

          return (
            <Polyline
              key={corridor.id}
              positions={points}
              pathOptions={{
                color: '#22c55e',
                weight: 5,
                opacity: 0.8,
                dashArray: '10, 10',
              }}
            />
          )
        })}
      </MapContainer>
    </div>
  )
}
