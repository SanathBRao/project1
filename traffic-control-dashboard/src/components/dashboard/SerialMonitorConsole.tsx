import React, { useState, useEffect, useRef } from 'react'
import { Terminal, Download, Trash2, ArrowDownCircle, Search, Radio, Send, ShieldAlert, CheckCircle2 } from 'lucide-react'

interface SerialLogEntry {
  id: string
  timestamp: string
  source: 'MASTER_ESP32' | 'SLAVE_ESP32' | 'ESP32_CAM' | 'BACKEND_FUSION' | string
  level: 'INFO' | 'WARN' | 'PREEMPTION' | 'ERROR' | string
  message: string
  raw?: string
}

export function SerialMonitorConsole() {
  const [logs, setLogs] = useState<SerialLogEntry[]>([])
  const [autoScroll, setAutoScroll] = useState(true)
  const [selectedSource, setSelectedSource] = useState<string>('ALL')
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [commandInput, setCommandInput] = useState('')
  const [isConnected, setIsConnected] = useState(false)
  const [connectedPort, setConnectedPort] = useState('Auto-Detect')
  const [sendingCmd, setSendingCmd] = useState(false)

  const consoleEndRef = useRef<HTMLDivElement>(null)

  // Fetch real telemetry logs from backend
  const fetchLogs = async () => {
    try {
      const res = await fetch('/hardware/serial-logs?limit=200')
      if (res.ok) {
        const data = await res.json()
        setIsConnected(data.is_connected)
        if (data.connected_port) setConnectedPort(data.connected_port)
        if (data.logs && Array.isArray(data.logs) && data.logs.length > 0) {
          setLogs(data.logs)
        }
      }
    } catch {
      // Fallback: keep existing logs if temporary network hiccup
    }
  }

  useEffect(() => {
    fetchLogs()
    const interval = setInterval(fetchLogs, 1500)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (autoScroll && consoleEndRef.current) {
      consoleEndRef.current.scrollTop = consoleEndRef.current.scrollHeight
    }
  }, [logs, autoScroll])

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    if (selectedSource !== 'ALL' && log.source !== selectedSource) return false
    if (selectedLevel !== 'ALL' && log.level !== selectedLevel) return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      return (
        log.message.toLowerCase().includes(q) ||
        log.source.toLowerCase().includes(q) ||
        log.timestamp.includes(q)
      )
    }
    return true
  })

  // Send hardware command
  const sendCommand = async (cmd: string) => {
    if (!cmd.trim()) return
    setSendingCmd(true)
    try {
      await fetch('/hardware/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd })
      })
      // Append immediate local visual feedback
      setLogs((prev) => [
        ...prev,
        {
          id: `cmd-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          source: 'BACKEND_FUSION',
          level: 'INFO',
          message: `>>> SENT COMMAND TO HARDWARE: ${cmd}`
        }
      ])
      setCommandInput('')
    } catch (err) {
      console.error('Failed to send hardware command:', err)
    } finally {
      setSendingCmd(false)
    }
  }

  // Export functions
  const exportAsJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(logs, null, 2))
    const dl = document.createElement('a')
    dl.setAttribute('href', dataStr)
    dl.setAttribute('download', `stms_serial_telemetry_${Date.now()}.json`)
    dl.click()
  }

  const exportAsCSV = () => {
    const headers = 'Timestamp,Source,Level,Message\n'
    const rows = logs
      .map(
        (l) =>
          `"${l.timestamp}","${l.source}","${l.level}","${l.message.replace(/"/g, '""')}"`
      )
      .join('\n')
    const dataStr = 'data:text/csv;charset=utf-8,' + encodeURIComponent(headers + rows)
    const dl = document.createElement('a')
    dl.setAttribute('href', dataStr)
    dl.setAttribute('download', `stms_serial_telemetry_${Date.now()}.csv`)
    dl.click()
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#080E1A]/95 shadow-2xl backdrop-blur overflow-hidden flex flex-col">
      {/* Console Top Toolbar */}
      <div className="border-b border-slate-800 bg-[#0D1527] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
            <Terminal size={17} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white tracking-wide uppercase font-mono">
                Hardware Serial Monitor & Event Stream
              </h3>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                  isConnected
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                <Radio size={10} className={isConnected ? 'animate-pulse' : ''} />
                {isConnected ? `CONNECTED: ${connectedPort} @ 115200 BAUD` : 'READY / LIVE TELEMETRY'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-mono">
              Captures bidirectional serial frames from Master ESP32, Slave signals & ESP32-CAM AI
            </p>
          </div>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-2">
          {/* Auto Scroll Toggle */}
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-medium border transition-colors ${
              autoScroll
                ? 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300'
                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            <ArrowDownCircle size={14} className={autoScroll ? 'text-cyan-400' : ''} />
            <span>Auto-Scroll: {autoScroll ? 'ON' : 'OFF'}</span>
          </button>

          {/* Clear Button */}
          <button
            onClick={() => setLogs([])}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono text-slate-400 hover:text-rose-400 bg-slate-900 border border-slate-800 hover:border-rose-500/30 transition-colors"
            title="Clear Console Buffer"
          >
            <Trash2 size={13} />
            <span>Clear</span>
          </button>

          {/* Export Dropdown */}
          <button
            onClick={exportAsCSV}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono text-slate-300 bg-slate-900 border border-slate-700 hover:border-cyan-500/50 hover:text-white transition-colors"
          >
            <Download size={13} />
            <span>CSV</span>
          </button>
          <button
            onClick={exportAsJSON}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono text-slate-300 bg-slate-900 border border-slate-700 hover:border-cyan-500/50 hover:text-white transition-colors"
          >
            <Download size={13} />
            <span>JSON</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="border-b border-slate-800/80 bg-[#091122] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        {/* Source Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-mono text-slate-500 uppercase mr-1">Source:</span>
          {['ALL', 'MASTER_ESP32', 'SLAVE_ESP32', 'ESP32_CAM', 'BACKEND_FUSION'].map((src) => (
            <button
              key={src}
              onClick={() => setSelectedSource(src)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium transition-all ${
                selectedSource === src
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow-sm shadow-cyan-950'
                  : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800'
              }`}
            >
              {src.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter telemetry log stream..."
            className="w-full pl-8 pr-3 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
          />
        </div>
      </div>

      {/* Terminal Viewport */}
      <div
        ref={consoleEndRef}
        className="h-80 overflow-y-auto p-3.5 font-mono text-[11.5px] leading-relaxed bg-[#050B14] space-y-1 selection:bg-cyan-900 selection:text-white"
      >
        {filteredLogs.length === 0 ? (
          <div className="py-16 text-center text-slate-600 font-mono space-y-2">
            <Terminal size={32} className="mx-auto opacity-30 text-cyan-400" />
            <p>No telemetry events matching current filter criteria.</p>
            <p className="text-[10px] text-slate-600">Hardware events stream automatically when ESP32 or camera is active.</p>
          </div>
        ) : (
          filteredLogs.map((log) => {
            const isPreempt = log.level === 'PREEMPTION'
            const isWarn = log.level === 'WARN'
            const isError = log.level === 'ERROR'
            const isCam = log.source === 'ESP32_CAM'
            const isSlave = log.source === 'SLAVE_ESP32'

            return (
              <div
                key={log.id}
                className={`flex items-start gap-2 px-2 py-0.5 rounded border transition-colors ${
                  isPreempt
                    ? 'bg-rose-950/30 border-rose-500/30 text-rose-200'
                    : isWarn
                    ? 'bg-amber-950/20 border-amber-500/30 text-amber-200'
                    : isError
                    ? 'bg-red-950/40 border-red-500/40 text-red-300'
                    : 'bg-transparent border-transparent text-slate-300 hover:bg-slate-900/40'
                }`}
              >
                {/* Timestamp */}
                <span className="text-slate-500 shrink-0 select-none">[{log.timestamp}]</span>

                {/* Source Badge */}
                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-bold shrink-0 border ${
                    isCam
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                      : isSlave
                      ? 'bg-purple-950 text-purple-300 border-purple-500/40'
                      : log.source === 'BACKEND_FUSION'
                      ? 'bg-amber-950 text-amber-300 border-amber-500/40'
                      : 'bg-cyan-950 text-cyan-300 border-cyan-500/40'
                  }`}
                >
                  {log.source.replace('_', ' ')}
                </span>

                {/* Level Tag */}
                <span
                  className={`text-[10px] font-bold shrink-0 ${
                    isPreempt
                      ? 'text-rose-400'
                      : isWarn
                      ? 'text-amber-400'
                      : isError
                      ? 'text-red-400'
                      : 'text-slate-400'
                  }`}
                >
                  [{log.level}]
                </span>

                {/* Message */}
                <span className="break-all font-mono">
                  {log.message}
                </span>
              </div>
            )
          })
        )}
      </div>

      {/* Command Sender Bar */}
      <div className="border-t border-slate-800 bg-[#091122] p-2.5 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 flex-1 min-w-[280px]">
          <span className="text-xs font-mono text-cyan-400 font-bold pl-1">&gt;</span>
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendCommand(commandInput)}
            placeholder="Type hardware command (e.g. CMD:GREEN, CMD:RED, CMD:RESET)..."
            className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs font-mono text-white placeholder-slate-600 focus:outline-none focus:border-cyan-500"
          />
          <button
            onClick={() => sendCommand(commandInput)}
            disabled={sendingCmd || !commandInput.trim()}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold disabled:opacity-40 transition-colors"
          >
            <Send size={12} />
            <span>Send</span>
          </button>
        </div>

        {/* Quick Action Hardware Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => sendCommand('CMD:GREEN')}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 text-[11px] font-mono font-bold transition-colors"
            title="Force Green Corridor Mode on Hardware Signals"
          >
            <CheckCircle2 size={12} />
            <span>Force Corridor Green</span>
          </button>
          <button
            onClick={() => sendCommand('CMD:RED')}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-[11px] font-mono font-bold transition-colors"
            title="Trigger All-Red Failsafe on Cross Traffic"
          >
            <ShieldAlert size={12} />
            <span>All-Red Failsafe</span>
          </button>
          <button
            onClick={() => sendCommand('CMD:RESET')}
            className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-mono font-bold transition-colors"
            title="Reset Normal Automated Signal Sequencing"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  )
}
