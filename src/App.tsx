import { useCallback, useEffect, useRef, useState } from 'react';
import { Usb, Unplug } from 'lucide-react';
import { CameraOverlayView } from './components/CameraOverlayView';
import { CodeSetupView } from './components/CodeSetupView';
import { HistoryView } from './components/HistoryView';
import { JarvisConsole } from './components/JarvisConsole';
import { MicrobitBoard } from './components/MicrobitBoard';
import { SerialMonitor } from './components/SerialMonitor';
import { useWebSerial } from './hooks/useWebSerial';
import {
  formatOutgoingSerialFrames,
  parseCommandFrame,
  parseIncomingSerialLine,
} from './lib/microbitProtocol';
import type {
  AppTab,
  BaudRate,
  ChatMessage,
  JarvisHardwareAction,
  MicrobitIconName,
  MicrobitPin,
  PinStates,
  ProtocolMode,
  ReplyMode,
  SensorReadings,
  SerialEntry,
} from './types/jarvis';
import { playMicrobitTone, speakJarvisReply } from './utils/audio';

const STORAGE_KEYS = {
  messages: 'mb_jarvis_messages_v1',
  protocol: 'mb_jarvis_protocol_v1',
  replyMode: 'mb_jarvis_reply_mode_v1',
  baudRate: 'mb_jarvis_baud_v1',
  voice: 'mb_jarvis_voice_v1',
  autoAsk: 'mb_jarvis_auto_ask_v1',
};

function nowStamp(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function readStored<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('workbench');
  const [baudRate, setBaudRate] = useState<BaudRate>(() =>
    readStored<BaudRate>(STORAGE_KEYS.baudRate, 115200),
  );
  const [protocolMode, setProtocolMode] = useState<ProtocolMode>(() =>
    readStored<ProtocolMode>(STORAGE_KEYS.protocol, 'command'),
  );
  const [replyMode, setReplyMode] = useState<ReplyMode>(() =>
    readStored<ReplyMode>(STORAGE_KEYS.replyMode, 'led-short'),
  );
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() =>
    readStored<boolean>(STORAGE_KEYS.voice, false),
  );
  const [autoAskOnButton, setAutoAskOnButton] = useState<boolean>(() =>
    readStored<boolean>(STORAGE_KEYS.autoAsk, true),
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    readStored<ChatMessage[]>(STORAGE_KEYS.messages, []),
  );
  const [serialLog, setSerialLog] = useState<SerialEntry[]>([
    {
      id: 'init-1',
      direction: 'system',
      data: 'Simulator ready at 115200 baud. Click Connect USB for a physical BBC micro:bit.',
      timestamp: nowStamp(),
      source: 'simulator',
    },
  ]);

  const [activeIcon, setActiveIcon] = useState<MicrobitIconName>('DIAMOND');
  const [scrollText, setScrollText] = useState('');
  const [scrollNonce, setScrollNonce] = useState(0);
  const [pins, setPins] = useState<PinStates>({ P0: false, P1: false, P2: false });
  const [sensors, setSensors] = useState<SensorReadings>({
    temperatureC: 23,
    lightLevel: 140,
    lastEvent: null,
    lastUpdatedAt: null,
  });
  const [sending, setSending] = useState(false);

  const sensorsRef = useRef(sensors);
  const pinsRef = useRef(pins);
  const messagesRef = useRef(messages);
  const autoAskRef = useRef(autoAskOnButton);
  const askJarvisRef = useRef<
    (
      text: string,
      trigger?: ChatMessage['trigger'],
      imageData?: { base64: string; mimeType: string },
    ) => Promise<void>
  >(async () => {});

  sensorsRef.current = sensors;
  pinsRef.current = pins;
  messagesRef.current = messages;
  autoAskRef.current = autoAskOnButton;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-80)));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.protocol, JSON.stringify(protocolMode));
      window.localStorage.setItem(STORAGE_KEYS.replyMode, JSON.stringify(replyMode));
      window.localStorage.setItem(STORAGE_KEYS.baudRate, JSON.stringify(baudRate));
      window.localStorage.setItem(STORAGE_KEYS.voice, JSON.stringify(voiceEnabled));
      window.localStorage.setItem(STORAGE_KEYS.autoAsk, JSON.stringify(autoAskOnButton));
    } catch {
      // Ignore storage errors
    }
  }, [protocolMode, replyMode, baudRate, voiceEnabled, autoAskOnButton]);

  const appendSerial = useCallback(
    (direction: SerialEntry['direction'], data: string, source: SerialEntry['source']) => {
      setSerialLog((prev) => [
        ...prev.slice(-249),
        { id: makeId(direction), direction, data, timestamp: nowStamp(), source },
      ]);
    },
    [],
  );

  const handleIncomingLine = useCallback(
    (line: string, source: 'usb' | 'simulator' = 'usb') => {
      appendSerial('rx', line, source);
      const parsed = parseIncomingSerialLine(line);
      const ts = nowStamp();

      if (parsed.kind === 'temperature') {
        const value = parsed.value ?? sensorsRef.current.temperatureC;
        setSensors((prev) => ({
          ...prev,
          temperatureC: value,
          lastEvent: `TEMP:${value}`,
          lastUpdatedAt: ts,
        }));
        if (autoAskRef.current) {
          void askJarvisRef.current(
            `Button A was pressed on my micro:bit. Temperature reads ${value} C. Comment briefly.`,
            'button-a',
          );
        }
        return;
      }

      if (parsed.kind === 'light') {
        const value = parsed.value ?? sensorsRef.current.lightLevel;
        setSensors((prev) => ({
          ...prev,
          lightLevel: value,
          lastEvent: `LIGHT:${value}`,
          lastUpdatedAt: ts,
        }));
        if (autoAskRef.current) {
          void askJarvisRef.current(
            `Button B was pressed on my micro:bit. Ambient light reads ${value} out of 255. Comment briefly.`,
            'button-b',
          );
        }
        return;
      }

      if (parsed.kind === 'button' && parsed.button === 'AB') {
        setSensors((prev) => ({ ...prev, lastEvent: 'BTN:AB', lastUpdatedAt: ts }));
        if (autoAskRef.current) {
          void askJarvisRef.current('Buttons A and B were pressed together. Give a brief status check.', 'button-ab');
        }
        return;
      }

      if (parsed.kind === 'logo') {
        setSensors((prev) => ({ ...prev, lastEvent: 'LOGO', lastUpdatedAt: ts }));
        if (autoAskRef.current) {
          void askJarvisRef.current('The touch logo was tapped. Greet me briefly.', 'logo');
        }
        return;
      }

      if (parsed.kind === 'shake') {
        setSensors((prev) => ({ ...prev, lastEvent: 'SHAKE', lastUpdatedAt: ts }));
        if (autoAskRef.current) {
          void askJarvisRef.current('The micro:bit was just shaken. React briefly.', 'shake');
        }
        return;
      }

      setSensors((prev) => ({ ...prev, lastEvent: line, lastUpdatedAt: ts }));
    },
    [appendSerial],
  );

  const webSerial = useWebSerial({
    baudRate,
    onLineReceived: (line) => handleIncomingLine(line, 'usb'),
    onSystemEvent: (message) => appendSerial('system', message, 'usb'),
  });

  const transmitFrame = useCallback(
    async (frame: string, source: 'jarvis' | 'manual' = 'jarvis') => {
      if (webSerial.connected) {
        await webSerial.writeLine(frame);
      }
      appendSerial('tx', frame, webSerial.connected ? 'usb' : source);

      const parsed = parseCommandFrame(frame);
      if (parsed.icon) {
        setActiveIcon(parsed.icon);
        setScrollText('');
      }
      if (parsed.pin) {
        setPins((prev) => ({ ...prev, [parsed.pin!.pin]: parsed.pin!.state }));
      }
      if (parsed.tone) {
        playMicrobitTone(parsed.tone);
      }
      if (parsed.text) {
        setScrollText(parsed.text);
        setScrollNonce((n) => n + 1);
      }
    },
    [webSerial, appendSerial],
  );

  const askJarvis = useCallback(
    async (
      rawText: string,
      trigger: ChatMessage['trigger'] = 'text',
      imageData?: { base64: string; mimeType: string },
    ) => {
      const trimmed = rawText.trim();
      if (!trimmed && !imageData) return;
      const effectiveText = trimmed || 'Briefly comment on what you see in front of the camera.';

      const userMessage: ChatMessage = {
        id: makeId('usr'),
        role: 'user',
        text: effectiveText,
        timestamp: nowStamp(),
        trigger,
      };
      setMessages((prev) => [...prev, userMessage]);
      setSending(true);

      try {
        const res = await fetch('/api/jarvis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: effectiveText,
            replyMode,
            protocolMode,
            connected: webSerial.connected,
            imageBase64: imageData?.base64,
            imageMimeType: imageData?.mimeType,
            sensors: {
              temperatureC: sensorsRef.current.temperatureC,
              lightLevel: sensorsRef.current.lightLevel,
            },
            pins: pinsRef.current,
            history: messagesRef.current
              .filter((m) => m.role !== 'error')
              .slice(-6)
              .map((m) => ({ role: m.role, text: m.text })),
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          reply?: string;
          ledText?: string;
          actions?: JarvisHardwareAction[];
          model?: string;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(payload.error || `Request failed with status ${res.status}.`);
        }

        const reply = payload.reply?.trim() || 'Done, sir.';
        const ledText = payload.ledText?.trim() || reply;
        const actions = Array.isArray(payload.actions) ? payload.actions : [];

        const frames = formatOutgoingSerialFrames(actions, ledText, protocolMode);
        for (const frame of frames) {
          await transmitFrame(frame, 'jarvis');
        }

        if (voiceEnabled) {
          speakJarvisReply(reply);
        }

        const assistantMessage: ChatMessage = {
          id: makeId('jrv'),
          role: 'assistant',
          text: reply,
          ledText,
          timestamp: nowStamp(),
          actions,
          serialFramesSent: frames,
          modelUsed: payload.model,
        };
        setMessages((prev) => [...prev, assistantMessage]);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to reach Jarvis right now.';
        setMessages((prev) => [
          ...prev,
          {
            id: makeId('err'),
            role: 'error',
            text: msg,
            timestamp: nowStamp(),
          },
        ]);
        appendSerial('system', `Jarvis error: ${msg}`, 'jarvis');
      } finally {
        setSending(false);
      }
    },
    [replyMode, protocolMode, webSerial.connected, voiceEnabled, transmitFrame, appendSerial],
  );

  askJarvisRef.current = askJarvis;

  const handleHardwareTrigger = (
    event: 'button-a' | 'button-b' | 'button-ab' | 'logo' | 'shake',
  ) => {
    if (event === 'button-a') {
      handleIncomingLine(`TEMP:${sensorsRef.current.temperatureC}`, 'simulator');
    } else if (event === 'button-b') {
      handleIncomingLine(`LIGHT:${sensorsRef.current.lightLevel}`, 'simulator');
    } else if (event === 'button-ab') {
      handleIncomingLine('BTN:AB', 'simulator');
    } else if (event === 'logo') {
      handleIncomingLine('LOGO', 'simulator');
    } else if (event === 'shake') {
      handleIncomingLine('SHAKE', 'simulator');
    }
  };

  const handleDirectIcon = (icon: MicrobitIconName) => {
    const frame = protocolMode === 'command' ? `ICON:${icon}` : icon;
    void transmitFrame(frame, 'manual');
  };

  const handleTogglePin = (pin: MicrobitPin) => {
    const nextState = !pins[pin];
    const frame = `PIN:${pin}:${nextState ? 1 : 0}`;
    setPins((prev) => ({ ...prev, [pin]: nextState }));
    void transmitFrame(frame, 'manual');
  };

  const handleUpdateSensor = (key: 'temperatureC' | 'lightLevel', value: number) => {
    setSensors((prev) => ({ ...prev, [key]: value }));
  };

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'workbench', label: 'Workbench' },
    { id: 'camera', label: 'Camera' },
    { id: 'serial', label: 'Serial Monitor' },
    { id: 'code', label: 'Code & Setup' },
    { id: 'history', label: 'History' },
  ];

  const activePinSummary = (['P0', 'P1', 'P2'] as MicrobitPin[])
    .filter((pin) => pins[pin])
    .join(', ');

  return (
    <div className="min-h-screen bg-lab-bg text-lab-ink flex flex-col">
      {/* Strict 3-zone top bar contract */}
      <header className="sticky top-0 z-20 bg-lab-surface/95 backdrop-blur border-b border-lab-border">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#workbench"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('workbench');
            }}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-lab-ink whitespace-nowrap shrink-0"
          >
            Microbit Jarvis
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 border-b-2 ${
                    active
                      ? 'text-lab-ink border-accent'
                      : 'text-lab-ink-muted border-transparent hover:text-lab-ink'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            disabled={webSerial.connecting}
            onClick={() => {
              if (webSerial.connected) {
                void webSerial.disconnect();
              } else {
                void webSerial.connect();
              }
            }}
            className={`inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 ${
              webSerial.connected
                ? 'bg-lab-surface text-lab-ink border border-lab-border-strong hover:bg-lab-subtle'
                : 'bg-accent text-white hover:bg-accent-hover'
            }`}
          >
            {webSerial.connected ? (
              <>
                <Unplug className="w-3.5 h-3.5" aria-hidden="true" />
                Disconnect USB
              </>
            ) : (
              <>
                <Usb className="w-3.5 h-3.5" aria-hidden="true" />
                {webSerial.connecting ? 'Connecting...' : 'Connect USB'}
              </>
            )}
          </button>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-lab-border px-4 flex items-center gap-5 overflow-x-auto h-10 text-xs font-medium"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-full border-b-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-lab-ink border-accent'
                    : 'text-lab-ink-muted border-transparent'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 py-6 flex flex-col gap-6">
        {/* Quiet unboxed workspace telemetry ribbon (zero-pill discipline) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-lab-border text-xs text-lab-ink-muted">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums">
            <span className={webSerial.connected ? 'text-emerald-700 font-semibold' : 'text-lab-ink font-medium'}>
              {webSerial.connected
                ? `● ${webSerial.portLabel ?? 'USB Connected'}`
                : '○ Simulator mode'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{baudRate} baud</span>
            <span aria-hidden="true">·</span>
            <span>{sensors.temperatureC.toFixed(1)} °C</span>
            <span aria-hidden="true">·</span>
            <span>Light {sensors.lightLevel}</span>
            <span aria-hidden="true">·</span>
            <span>Pins: {activePinSummary || 'All low'}</span>
          </div>

          {webSerial.error && (
            <div className="flex items-center gap-3 text-amber-800 font-sans">
              <span>{webSerial.error}</span>
              <button
                type="button"
                onClick={webSerial.clearError}
                className="underline hover:text-amber-950 cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}
        </div>

        {activeTab === 'workbench' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5">
              <MicrobitBoard
                connected={webSerial.connected}
                activeIcon={activeIcon}
                scrollText={scrollText}
                scrollNonce={scrollNonce}
                pins={pins}
                sensors={sensors}
                autoAskOnButton={autoAskOnButton}
                onToggleAutoAsk={() => setAutoAskOnButton((v) => !v)}
                onHardwareTrigger={handleHardwareTrigger}
                onDirectIcon={handleDirectIcon}
                onTogglePin={handleTogglePin}
                onUpdateSensor={handleUpdateSensor}
              />
            </div>

            <div className="lg:col-span-7 flex flex-col">
              <JarvisConsole
                messages={messages}
                sending={sending}
                replyMode={replyMode}
                protocolMode={protocolMode}
                voiceEnabled={voiceEnabled}
                onChangeReplyMode={setReplyMode}
                onChangeProtocolMode={setProtocolMode}
                onToggleVoice={() => setVoiceEnabled((v) => !v)}
                onSend={(text, trigger) => {
                  void askJarvis(text, trigger);
                }}
                onClearConversation={() => setMessages([])}
              />
            </div>
          </div>
        )}

        {activeTab === 'camera' && (
          <CameraOverlayView
            connected={webSerial.connected}
            baudRate={baudRate}
            activeIcon={activeIcon}
            scrollText={scrollText}
            scrollNonce={scrollNonce}
            pins={pins}
            sensors={sensors}
            messages={messages}
            sending={sending}
            voiceEnabled={voiceEnabled}
            onToggleVoice={() => setVoiceEnabled((v) => !v)}
            onHardwareTrigger={handleHardwareTrigger}
            onDirectIcon={handleDirectIcon}
            onTogglePin={handleTogglePin}
            onSend={(text, trigger, imageData) => {
              void askJarvis(text, trigger, imageData);
            }}
          />
        )}

        {activeTab === 'serial' && (
          <SerialMonitor
            entries={serialLog}
            connected={webSerial.connected}
            baudRate={baudRate}
            protocolMode={protocolMode}
            onChangeBaudRate={setBaudRate}
            onChangeProtocolMode={setProtocolMode}
            onSendRawFrame={(frame) => {
              void transmitFrame(frame, 'manual');
            }}
            onSimulateIncoming={(frame) => handleIncomingLine(frame, 'simulator')}
            onClearLog={() => setSerialLog([])}
          />
        )}

        {activeTab === 'code' && (
          <CodeSetupView
            baudRate={baudRate}
            protocolMode={protocolMode}
            onChangeBaudRate={setBaudRate}
            onChangeProtocolMode={setProtocolMode}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            messages={messages}
            onClearHistory={() => setMessages([])}
          />
        )}
      </main>
    </div>
  );
}
