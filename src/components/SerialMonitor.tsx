import { type FormEvent, useState } from 'react';
import { Download, Send, Trash2 } from 'lucide-react';
import type { BaudRate, ProtocolMode, SerialEntry } from '../types/jarvis';

interface SerialMonitorProps {
  entries: SerialEntry[];
  connected: boolean;
  baudRate: BaudRate;
  protocolMode: ProtocolMode;
  onChangeBaudRate: (baud: BaudRate) => void;
  onChangeProtocolMode: (mode: ProtocolMode) => void;
  onSendRawFrame: (frame: string) => void;
  onSimulateIncoming: (frame: string) => void;
  onClearLog: () => void;
}

type DirectionFilter = 'all' | 'tx' | 'rx' | 'system';

export function SerialMonitor({
  entries,
  connected,
  baudRate,
  protocolMode,
  onChangeBaudRate,
  onChangeProtocolMode,
  onSendRawFrame,
  onSimulateIncoming,
  onClearLog,
}: SerialMonitorProps) {
  const [filter, setFilter] = useState<DirectionFilter>('all');
  const [rawFrame, setRawFrame] = useState('');

  const filtered = entries.filter((entry) => (filter === 'all' ? true : entry.direction === filter));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = rawFrame.trim();
    if (!trimmed) return;
    setRawFrame('');
    onSendRawFrame(trimmed);
  };

  const handleExport = () => {
    const content = entries
      .map((entry) => `${entry.timestamp}\t${entry.direction.toUpperCase()}\t${entry.source}\t${entry.data}`)
      .join('\n');
    const blob = new Blob([`timestamp\tdirection\tsource\tdata\n${content}`], {
      type: 'text/tab-separated-values;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'microbit-serial-log.tsv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Serial monitor" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-lab-ink">Serial Monitor</h1>
          <p className="text-sm text-lab-ink-muted mt-0.5">
            Inspect raw newline-terminated TX and RX frames between this console and your micro:bit.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="inline-flex items-center gap-2 text-xs text-lab-ink-muted">
            <span>Baud rate</span>
            <select
              value={baudRate}
              disabled={connected}
              onChange={(e) => onChangeBaudRate(Number(e.target.value) as BaudRate)}
              className="h-9 px-2.5 font-mono text-xs bg-lab-surface border border-lab-border rounded-md text-lab-ink disabled:opacity-50"
            >
              <option value={115200}>115200</option>
              <option value={9600}>9600</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-lab-ink-muted">
            <span>Framing</span>
            <select
              value={protocolMode}
              onChange={(e) => onChangeProtocolMode(e.target.value as ProtocolMode)}
              className="h-9 px-2.5 text-xs bg-lab-surface border border-lab-border rounded-md text-lab-ink"
            >
              <option value="command">Commands (ICON/PIN/TEXT)</option>
              <option value="plain">Plain text</option>
            </select>
          </label>
        </div>
      </div>

      <div className="bg-lab-surface border border-lab-border rounded-xl overflow-hidden flex flex-col">
        {/* Controls strip */}
        <div className="px-4 py-3 border-b border-lab-border flex flex-wrap items-center justify-between gap-3">
          <div
            role="group"
            aria-label="Filter serial frames"
            className="inline-flex items-center p-0.5 bg-lab-subtle rounded-md border border-lab-border"
          >
            {(['all', 'tx', 'rx', 'system'] as DirectionFilter[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-lab-surface text-lab-ink shadow-xs'
                    : 'text-lab-ink-muted hover:text-lab-ink'
                }`}
              >
                {key === 'all' ? 'All' : key === 'system' ? 'System' : key.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-lab-ink bg-lab-surface border border-lab-border rounded-md hover:bg-lab-subtle disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export
            </button>
            <button
              type="button"
              onClick={onClearLog}
              disabled={entries.length === 0}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-lab-ink bg-lab-surface border border-lab-border rounded-md hover:bg-lab-subtle disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear log
            </button>
          </div>
        </div>

        {/* Log table */}
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto bg-[#0f1318] text-slate-200 font-mono text-xs">
          {filtered.length === 0 ? (
            <p className="px-4 py-10 text-slate-400">
              No serial frames logged yet. Send a message, press Button A on the board, or inject a
              raw command below.
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-[#171c24] text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 px-4 font-medium w-24">Time</th>
                  <th className="py-2 px-3 font-medium w-20">Dir</th>
                  <th className="py-2 px-3 font-medium w-24">Source</th>
                  <th className="py-2 px-4 font-medium">Payload</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-white/[0.03]">
                    <td className="py-2 px-4 text-slate-400 tabular-nums whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td
                      className={`py-2 px-3 font-semibold whitespace-nowrap ${
                        entry.direction === 'tx'
                          ? 'text-amber-400'
                          : entry.direction === 'rx'
                            ? 'text-emerald-400'
                            : 'text-sky-300'
                      }`}
                    >
                      {entry.direction.toUpperCase()}
                    </td>
                    <td className="py-2 px-3 text-slate-400 whitespace-nowrap">{entry.source}</td>
                    <td className="py-2 px-4 text-slate-100 break-all">{entry.data}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Raw TX composer */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 border-t border-lab-border bg-lab-surface flex flex-wrap items-center gap-2"
        >
          <label htmlFor="raw-serial-frame" className="sr-only">
            Raw serial command
          </label>
          <input
            id="raw-serial-frame"
            type="text"
            value={rawFrame}
            onChange={(e) => setRawFrame(e.target.value)}
            placeholder="Send frame (e.g. ICON:HEART, PIN:P0:1, TEXT:Hello)"
            className="flex-1 min-w-[220px] h-9 px-3 font-mono text-xs bg-lab-bg border border-lab-border rounded-md text-lab-ink placeholder:text-lab-ink-subtle focus:bg-lab-surface focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={!rawFrame.trim()}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            Send TX
          </button>
          <button
            type="button"
            onClick={() => onSimulateIncoming('TEMP:27.5')}
            className="h-9 px-3 text-xs font-mono text-lab-ink bg-lab-subtle border border-lab-border rounded-md hover:bg-lab-border/70 cursor-pointer whitespace-nowrap shrink-0"
          >
            Test RX TEMP:27.5
          </button>
        </form>
      </div>
    </section>
  );
}
