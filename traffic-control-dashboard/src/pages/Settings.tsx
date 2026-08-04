import { useState } from 'react'
import { Panel } from '../components/common/Panel'
import { Badge } from '../components/common/Badge'

export function Settings() {
  const [mqttBroker, setMqttBroker] = useState('mqtt://localhost:1883')
  const [apiUrl, setApiUrl] = useState('http://localhost:8000')
  const [refreshRate, setRefreshRate] = useState('2500')
  const [saved, setSaved] = useState(false)

  function handleSave() {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#F8FAFC]">Settings</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Backend Configuration" eyebrow="API & MQTT">
          <div className="space-y-4">
            {[
              { id: 'mqtt-broker', label: 'MQTT Broker URL', value: mqttBroker, setter: setMqttBroker },
              { id: 'api-url', label: 'FastAPI Base URL', value: apiUrl, setter: setApiUrl },
              { id: 'refresh-rate', label: 'Data Refresh Rate (ms)', value: refreshRate, setter: setRefreshRate },
            ].map((field) => (
              <div key={field.id}>
                <label htmlFor={field.id} className="mb-1.5 block text-xs font-semibold uppercase text-slate-400">{field.label}</label>
                <input id={field.id} type="text" value={field.value} onChange={(e) => field.setter(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-700/70 bg-slate-900/60 px-3 text-sm text-[#F8FAFC] outline-none transition focus:border-[#3B82F6]/60 focus:ring-2 focus:ring-[#3B82F6]/20" />
              </div>
            ))}
            <button onClick={handleSave}
              className="flex h-10 items-center gap-2 rounded-lg border border-[#22C55E]/50 bg-[#22C55E] px-4 font-semibold text-[#0F172A] transition hover:bg-[#86EFAC]">
              {saved ? '✅ Saved!' : 'Save Settings'}
            </button>
          </div>
        </Panel>

        <Panel title="System Information" eyebrow="Build Info">
          <div className="space-y-3 text-sm">
            {[
              { label: 'App Version', value: 'v1.0.0' },
              { label: 'Build', value: 'React 19 + Vite 8' },
              { label: 'Map Provider', value: 'OpenStreetMap + Leaflet' },
              { label: 'AI Model', value: 'CNN-LSTM (MFCC)' },
              { label: 'Backend', value: 'FastAPI + WebSocket' },
              { label: 'Status', value: 'DEMO MODE' },
            ].map((item) => (
              <div key={item.label} className="flex items-center justify-between border-b border-slate-700/40 pb-2 last:border-0">
                <span className="text-slate-400">{item.label}</span>
                <Badge tone={item.value === 'DEMO MODE' ? 'orange' : 'white'}>{item.value}</Badge>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
