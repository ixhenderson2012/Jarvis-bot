import { useEffect, useMemo, useState } from 'react';
import { Activity, Check, Heart, AlertTriangle, Sparkles, Eraser } from 'lucide-react';
import {
  countActiveLeds,
  MICROBIT_ICONS,
  sliceMatrixFrame,
  textToMatrixColumns,
} from '../lib/microbitProtocol';
import type {
  MicrobitIconName,
  MicrobitPin,
  PinStates,
  SensorReadings,
} from '../types/jarvis';

interface MicrobitBoardProps {
  connected: boolean;
  activeIcon: MicrobitIconName;
  scrollText: string;
  scrollNonce: number;
  pins: PinStates;
  sensors: SensorReadings;
  autoAskOnButton: boolean;
  onToggleAutoAsk: () => void;
  onHardwareTrigger: (event: 'button-a' | 'button-b' | 'button-ab' | 'logo' | 'shake') => void;
  onDirectIcon: (icon: MicrobitIconName) => void;
  onTogglePin: (pin: MicrobitPin) => void;
  onUpdateSensor: (key: 'temperatureC' | 'lightLevel', value: number) => void;
}

const DIRECT_ICONS: Array<{ name: MicrobitIconName; label: string; icon: typeof Heart }> = [
  { name: 'HEART', label: 'Heart', icon: Heart },
  { name: 'CHECK', label: 'Check', icon: Check },
  { name: 'ALERT', label: 'Alert', icon: AlertTriangle },
  { name: 'STAR', label: 'Star', icon: Sparkles },
  { name: 'CLEAR', label: 'Clear', icon: Eraser },
];

export function MicrobitBoard({
  connected,
  activeIcon,
  scrollText,
  scrollNonce,
  pins,
  sensors,
  autoAskOnButton,
  onToggleAutoAsk,
  onHardwareTrigger,
  onDirectIcon,
  onTogglePin,
  onUpdateSensor,
}: MicrobitBoardProps) {
  const [scrollOffset, setScrollOffset] = useState<number | null>(null);
  const [shaking, setShaking] = useState(false);

  const columns = useMemo(
    () => (scrollText ? textToMatrixColumns(scrollText) : []),
    [scrollText],
  );

  useEffect(() => {
    if (!scrollText || columns.length <= 5) {
      setScrollOffset(null);
      return;
    }

    const maxOffset = columns.length - 5;
    let current = 0;
    setScrollOffset(0);

    const timer = window.setInterval(() => {
      current += 1;
      if (current > maxOffset) {
        window.clearInterval(timer);
        setScrollOffset(null);
      } else {
        setScrollOffset(current);
      }
    }, 105);

    return () => window.clearInterval(timer);
  }, [scrollText, scrollNonce, columns.length]);

  const displayedMatrix = useMemo(() => {
    if (scrollOffset !== null && columns.length >= 5) {
      return sliceMatrixFrame(columns, scrollOffset);
    }
    return MICROBIT_ICONS[activeIcon] ?? MICROBIT_ICONS.DIAMOND;
  }, [scrollOffset, columns, activeIcon]);

  const activeLedCount = countActiveLeds(displayedMatrix);

  const handleShake = () => {
    setShaking(true);
    onHardwareTrigger('shake');
    window.setTimeout(() => setShaking(false), 380);
  };

  return (
    <section
      aria-label="BBC micro:bit interactive board"
      className="flex flex-col gap-6"
    >
      {/* Hardware PCB Stage */}
      <div
        className={`relative rounded-xl bg-pcb text-slate-100 border border-pcb-edge px-5 pt-6 pb-4 transition-transform duration-150 ${
          shaking ? '-translate-x-1 rotate-[0.6deg]' : ''
        }`}
        data-testid="microbit-board"
        data-icon={activeIcon}
        data-scrolling={scrollOffset !== null ? 'true' : 'false'}
        data-active-leds={activeLedCount}
      >
        {/* Top silkscreen header */}
        <div className="flex items-center justify-between mb-5 text-xs font-mono text-slate-400">
          <span>BBC micro:bit V2</span>
          <button
            type="button"
            onClick={() => onHardwareTrigger('logo')}
            aria-label="Press touch logo on micro:bit"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-gold/50 text-gold-bright hover:bg-gold/15 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="inline-block w-2.5 h-1.5 rounded-full bg-gold-bright" aria-hidden="true" />
            Logo
          </button>
        </div>

        {/* Main faceplate: Button A — 5x5 LED Matrix — Button B */}
        <div className="flex items-center justify-between gap-4 sm:gap-6">
          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => onHardwareTrigger('button-a')}
              aria-label="Press Button A (send temperature)"
              className="w-12 h-12 rounded-md bg-pcb-elevated border border-slate-600 flex items-center justify-center hover:border-slate-400 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <span className="w-5 h-5 rounded-full bg-slate-950 border border-slate-500 shadow-inner" />
            </button>
            <span className="font-mono text-xs text-slate-300">A</span>
            <span className="font-mono text-[10px] text-slate-500">TEMP</span>
          </div>

          {/* 5x5 LED Matrix */}
          <div
            className="flex-1 max-w-[240px] aspect-square rounded-lg bg-[#0d0f13] border border-slate-800 p-4 grid grid-cols-5 grid-rows-5 gap-2.5"
            role="img"
            aria-label={
              scrollOffset !== null
                ? `Scrolling LED message: ${scrollText}`
                : `5 by 5 LED matrix showing ${activeIcon.toLowerCase()} icon`
            }
          >
            {displayedMatrix.map((row, rowIndex) =>
              row.map((cell, colIndex) => {
                const isOn = cell > 0;
                return (
                  <div
                    key={`${rowIndex}-${colIndex}`}
                    data-led-on={isOn ? '1' : '0'}
                    className={`rounded-[3px] transition-colors duration-75 ${
                      isOn
                        ? 'bg-led-on shadow-[0_0_10px_rgba(255,59,48,0.75)]'
                        : 'bg-led-off'
                    }`}
                  />
                );
              }),
            )}
          </div>

          <div className="flex flex-col items-center gap-1.5">
            <button
              type="button"
              onClick={() => onHardwareTrigger('button-b')}
              aria-label="Press Button B (send light level)"
              className="w-12 h-12 rounded-md bg-pcb-elevated border border-slate-600 flex items-center justify-center hover:border-slate-400 active:scale-95 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
            >
              <span className="w-5 h-5 rounded-full bg-slate-950 border border-slate-500 shadow-inner" />
            </button>
            <span className="font-mono text-xs text-slate-300">B</span>
            <span className="font-mono text-[10px] text-slate-500">LIGHT</span>
          </div>
        </div>

        {/* Chord & Shake triggers */}
        <div className="flex items-center justify-center gap-3 mt-5">
          <button
            type="button"
            onClick={() => onHardwareTrigger('button-ab')}
            className="px-3 py-1.5 text-xs font-mono text-slate-200 rounded border border-slate-700 hover:border-slate-500 hover:bg-white/5 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            Press A+B
          </button>
          <button
            type="button"
            onClick={handleShake}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono text-slate-200 rounded border border-slate-700 hover:border-slate-500 hover:bg-white/5 active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Activity className="w-3.5 h-3.5" aria-hidden="true" />
            Shake
          </button>
        </div>

        {/* Last LED readout line */}
        <div className="mt-4 pt-3 border-t border-slate-800/90 flex items-center justify-between gap-2 text-xs font-mono text-slate-400">
          <span className="truncate">
            {scrollText ? `LED: "${scrollText}"` : `Icon: ${activeIcon}`}
          </span>
          <span className="tabular-nums shrink-0">{activeLedCount}/25 LEDs</span>
        </div>

        {/* Gold Edge Connector Fingers (P0, P1, P2, 3V, GND) */}
        <div className="mt-5 -mx-5 px-5 pt-3 border-t border-pcb-edge grid grid-cols-5 gap-2.5 text-center">
          {(['P0', 'P1', 'P2'] as MicrobitPin[]).map((pin) => {
            const isHigh = pins[pin];
            return (
              <button
                key={pin}
                type="button"
                onClick={() => onTogglePin(pin)}
                aria-pressed={isHigh}
                aria-label={`Toggle edge pin ${pin} ${isHigh ? 'off' : 'on'}`}
                className="group flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              >
                <span className="font-mono text-[11px] text-slate-300 group-hover:text-white">
                  {pin} {isHigh ? 'HI' : 'LO'}
                </span>
                <span
                  className={`w-full h-7 rounded-t-sm rounded-b-lg border transition-all flex items-center justify-center ${
                    isHigh
                      ? 'bg-gold-bright border-amber-300 shadow-[0_0_12px_rgba(224,184,97,0.5)]'
                      : 'bg-gold/75 border-gold hover:bg-gold'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full border ${
                      isHigh ? 'bg-led-on border-red-200' : 'bg-pcb border-amber-900/60'
                    }`}
                  />
                </span>
              </button>
            );
          })}
          <div className="flex flex-col items-center gap-1.5">
            <span className="font-mono text-[11px] text-slate-300">3V</span>
            <span className="w-full h-7 rounded-t-sm rounded-b-lg bg-gold/55 border border-gold/70 flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-pcb border border-amber-900/50" />
            </span>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <span className="font-mono text-[11px] text-slate-300">GND</span>
            <span className="w-full h-7 rounded-t-sm rounded-b-lg bg-gold/55 border border-gold/70 flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full bg-pcb border border-amber-900/50" />
            </span>
          </div>
        </div>
      </div>

      {/* Direct Hardware Controls (no card nesting — hairline sections) */}
      <div className="flex flex-col gap-5 pt-1">
        <div className="flex flex-col gap-2.5 pb-5 border-b border-lab-border">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-lab-ink">Direct LED test</h2>
            <span className="text-xs text-lab-ink-subtle">Sends instantly over serial</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {DIRECT_ICONS.map(({ name, label, icon: Icon }) => {
              const isSelected = activeIcon === name && scrollOffset === null;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => onDirectIcon(name)}
                  aria-pressed={isSelected}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-accent text-white border-accent'
                      : 'bg-lab-surface text-lab-ink border-lab-border hover:border-lab-border-strong hover:bg-lab-subtle'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-lab-ink">
              {connected ? 'Live sensor telemetry' : 'Virtual sensor calibration'}
            </h2>
            <label className="inline-flex items-center gap-2 text-xs text-lab-ink-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoAskOnButton}
                onChange={onToggleAutoAsk}
                className="accent-accent w-3.5 h-3.5"
              />
              Auto-ask Jarvis on button press
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <label className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-lab-ink-muted">Temperature</span>
                <span className="font-mono text-sm font-semibold text-lab-ink tabular-nums">
                  {sensors.temperatureC.toFixed(1)} °C
                </span>
              </div>
              <input
                type="range"
                min={-5}
                max={45}
                step={0.5}
                value={sensors.temperatureC}
                onChange={(e) => onUpdateSensor('temperatureC', Number(e.target.value))}
                disabled={connected}
                className="w-full accent-accent disabled:opacity-50"
              />
            </label>

            <label className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-lab-ink-muted">Ambient light</span>
                <span className="font-mono text-sm font-semibold text-lab-ink tabular-nums">
                  {sensors.lightLevel} / 255
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={255}
                step={1}
                value={sensors.lightLevel}
                onChange={(e) => onUpdateSensor('lightLevel', Number(e.target.value))}
                disabled={connected}
                className="w-full accent-accent disabled:opacity-50"
              />
            </label>
          </div>

          {sensors.lastEvent && (
            <p className="text-xs font-mono text-lab-ink-subtle">
              Last board event: {sensors.lastEvent}
              {sensors.lastUpdatedAt ? ` · ${sensors.lastUpdatedAt}` : ''}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
