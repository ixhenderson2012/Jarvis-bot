import { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import {
  buildMakeCodeTemplate,
  buildMicroPythonTemplate,
  buildPythonBridgeTemplate,
} from '../lib/codeTemplates';
import type { BaudRate, ProtocolMode } from '../types/jarvis';

interface CodeSetupViewProps {
  baudRate: BaudRate;
  protocolMode: ProtocolMode;
  onChangeBaudRate: (baud: BaudRate) => void;
  onChangeProtocolMode: (mode: ProtocolMode) => void;
}

type CodeTab = 'makecode' | 'python' | 'micropython';

export function CodeSetupView({
  baudRate,
  protocolMode,
  onChangeBaudRate,
  onChangeProtocolMode,
}: CodeSetupViewProps) {
  const [activeTab, setActiveTab] = useState<CodeTab>('makecode');
  const [copiedTab, setCopiedTab] = useState<CodeTab | null>(null);

  const codeBundle = useMemo(() => {
    if (activeTab === 'makecode') {
      return {
        filename: 'microbit-jarvis.ts',
        title: 'MakeCode receiver (JavaScript / TypeScript)',
        subtitle:
          'Paste into makecode.microbit.org under the JavaScript tab, then flash to your BBC micro:bit over USB.',
        code: buildMakeCodeTemplate(baudRate, protocolMode),
      };
    }
    if (activeTab === 'python') {
      return {
        filename: 'jarvis.py',
        title: 'Local Python bridge (jarvis.py)',
        subtitle:
          'Use this desktop script if your browser lacks Web Serial support or you prefer running from a terminal.',
        code: buildPythonBridgeTemplate(baudRate, protocolMode),
      };
    }
    return {
      filename: 'main.py',
      title: 'MicroPython receiver (main.py)',
      subtitle:
        'Alternative firmware for the official python.microbit.org editor with full ICON, PIN, and scrolling text support.',
      code: buildMicroPythonTemplate(baudRate),
    };
  }, [activeTab, baudRate, protocolMode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeBundle.code);
      setCopiedTab(activeTab);
      window.setTimeout(() => setCopiedTab(null), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleDownload = () => {
    const blob = new Blob([codeBundle.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = codeBundle.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-label="Code and hardware setup" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-lab-ink">Code & Hardware Setup</h1>
          <p className="text-sm text-lab-ink-muted mt-0.5">
            Ready-to-flash receiver scripts synced to your current baud rate and serial framing.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <label className="inline-flex items-center gap-2 text-xs text-lab-ink-muted">
            <span>Baud</span>
            <select
              value={baudRate}
              onChange={(e) => onChangeBaudRate(Number(e.target.value) as BaudRate)}
              className="h-9 px-2.5 font-mono text-xs bg-lab-surface border border-lab-border rounded-md text-lab-ink"
            >
              <option value={115200}>115200</option>
              <option value={9600}>9600</option>
            </select>
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-lab-ink-muted">
            <span>Mode</span>
            <select
              value={protocolMode}
              onChange={(e) => onChangeProtocolMode(e.target.value as ProtocolMode)}
              className="h-9 px-2.5 text-xs bg-lab-surface border border-lab-border rounded-md text-lab-ink"
            >
              <option value="command">Commands</option>
              <option value="plain">Plain text</option>
            </select>
          </label>
        </div>
      </div>

      {/* 4-step editorial setup guide */}
      <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 py-5 border-y border-lab-border">
        <li className="flex flex-col gap-1">
          <span className="text-xs font-mono text-accent">01</span>
          <h2 className="text-sm font-semibold text-lab-ink">Connect micro:bit</h2>
          <p className="text-xs text-lab-ink-muted leading-relaxed">
            Plug your BBC micro:bit V1 or V2 into your computer with a data-capable USB cable.
          </p>
        </li>
        <li className="flex flex-col gap-1">
          <span className="text-xs font-mono text-accent">02</span>
          <h2 className="text-sm font-semibold text-lab-ink">Flash receiver code</h2>
          <p className="text-xs text-lab-ink-muted leading-relaxed">
            Copy the MakeCode or MicroPython receiver below and download the compiled HEX onto the
            MICROBIT drive.
          </p>
        </li>
        <li className="flex flex-col gap-1">
          <span className="text-xs font-mono text-accent">03</span>
          <h2 className="text-sm font-semibold text-lab-ink">Choose your bridge</h2>
          <p className="text-xs text-lab-ink-muted leading-relaxed">
            Click Connect USB in Chrome/Edge for direct browser Web Serial, or run jarvis.py locally
            with pyserial.
          </p>
        </li>
        <li className="flex flex-col gap-1">
          <span className="text-xs font-mono text-accent">04</span>
          <h2 className="text-sm font-semibold text-lab-ink">Test Button A</h2>
          <p className="text-xs text-lab-ink-muted leading-relaxed">
            Press Button A to transmit TEMP over serial. Jarvis reads the sensor and scrolls a concise
            reply on the LED grid.
          </p>
        </li>
      </ol>

      {/* Code panel */}
      <div className="bg-lab-surface border border-lab-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-lab-border flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Code templates"
            className="inline-flex items-center p-0.5 bg-lab-subtle rounded-md border border-lab-border"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'makecode'}
              onClick={() => setActiveTab('makecode')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'makecode'
                  ? 'bg-lab-surface text-lab-ink shadow-xs'
                  : 'text-lab-ink-muted hover:text-lab-ink'
              }`}
            >
              MakeCode (TS)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'python'}
              onClick={() => setActiveTab('python')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'python'
                  ? 'bg-lab-surface text-lab-ink shadow-xs'
                  : 'text-lab-ink-muted hover:text-lab-ink'
              }`}
            >
              Python (jarvis.py)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'micropython'}
              onClick={() => setActiveTab('micropython')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'micropython'
                  ? 'bg-lab-surface text-lab-ink shadow-xs'
                  : 'text-lab-ink-muted hover:text-lab-ink'
              }`}
            >
              MicroPython
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-lab-ink bg-lab-surface border border-lab-border rounded-md hover:bg-lab-subtle cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedTab === activeTab ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy code
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download {codeBundle.filename}
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 border-b border-lab-border bg-lab-bg/60">
          <p className="text-xs font-medium text-lab-ink">{codeBundle.title}</p>
          <p className="text-xs text-lab-ink-muted mt-0.5">{codeBundle.subtitle}</p>
        </div>

        <pre className="p-4 overflow-x-auto bg-[#0f1318] text-slate-100 font-mono text-xs leading-relaxed max-h-[480px] overflow-y-auto">
          <code>{codeBundle.code}</code>
        </pre>
      </div>
    </section>
  );
}
