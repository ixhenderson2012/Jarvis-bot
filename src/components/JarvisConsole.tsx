import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import type { ChatMessage, ProtocolMode, ReplyMode } from '../types/jarvis';

interface JarvisConsoleProps {
  messages: ChatMessage[];
  sending: boolean;
  replyMode: ReplyMode;
  protocolMode: ProtocolMode;
  voiceEnabled: boolean;
  onChangeReplyMode: (mode: ReplyMode) => void;
  onChangeProtocolMode: (mode: ProtocolMode) => void;
  onToggleVoice: () => void;
  onSend: (text: string, trigger?: ChatMessage['trigger']) => void;
  onClearConversation: () => void;
}

const QUICK_PROMPTS: Array<{ label: string; prompt: string }> = [
  { label: 'Temp check', prompt: 'Check room temperature' },
  { label: 'Show heart', prompt: 'Celebrate with a heart' },
  { label: 'Pin P0 on', prompt: 'Turn on pin P0' },
  { label: 'Alert mode', prompt: 'Raise an alert' },
  { label: 'Light check', prompt: 'Check ambient light' },
  { label: 'Checkmark', prompt: 'Show an all clear checkmark' },
];

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function JarvisConsole({
  messages,
  sending,
  replyMode,
  protocolMode,
  voiceEnabled,
  onChangeReplyMode,
  onChangeProtocolMode,
  onToggleVoice,
  onSend,
  onClearConversation,
}: JarvisConsoleProps) {
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition,
    );

  const toggleListen = () => {
    setSpeechNote(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!SpeechCtor) {
      setSpeechNote('Voice input requires Chrome or Edge.');
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onSend(transcript, 'voice');
        }
      };
      recognition.onerror = () => {
        setSpeechNote('Microphone input stopped or permission was denied.');
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setSpeechNote('Could not start microphone recognition.');
      setListening(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setDraft('');
    onSend(trimmed, 'text');
  };

  return (
    <section
      aria-label="Jarvis assistant console"
      className="flex-1 flex flex-col bg-lab-surface border border-lab-border rounded-xl overflow-hidden min-h-[560px] lg:h-full lg:max-h-[780px]"
    >
      {/* Toolbar header */}
      <div className="px-5 py-3.5 border-b border-lab-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <h2 className="text-sm font-semibold text-lab-ink whitespace-nowrap">Jarvis console</h2>
          <span className="text-xs text-lab-ink-subtle whitespace-nowrap hidden sm:inline">
            {protocolMode === 'command' ? 'Function calling active' : 'Plain text mode'}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div
            role="group"
            aria-label="Reply length mode"
            className="inline-flex items-center p-0.5 bg-lab-subtle rounded-md border border-lab-border"
          >
            <button
              type="button"
              onClick={() => onChangeReplyMode('led-short')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                replyMode === 'led-short'
                  ? 'bg-lab-surface text-lab-ink shadow-xs'
                  : 'text-lab-ink-muted hover:text-lab-ink'
              }`}
            >
              LED short
            </button>
            <button
              type="button"
              onClick={() => onChangeReplyMode('detailed')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                replyMode === 'detailed'
                  ? 'bg-lab-surface text-lab-ink shadow-xs'
                  : 'text-lab-ink-muted hover:text-lab-ink'
              }`}
            >
              Detailed
            </button>
          </div>

          <div
            role="group"
            aria-label="Serial protocol mode"
            className="inline-flex items-center p-0.5 bg-lab-subtle rounded-md border border-lab-border"
          >
            <button
              type="button"
              onClick={() => onChangeProtocolMode('command')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                protocolMode === 'command'
                  ? 'bg-lab-surface text-lab-ink shadow-xs'
                  : 'text-lab-ink-muted hover:text-lab-ink'
              }`}
            >
              Commands
            </button>
            <button
              type="button"
              onClick={() => onChangeProtocolMode('plain')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                protocolMode === 'plain'
                  ? 'bg-lab-surface text-lab-ink shadow-xs'
                  : 'text-lab-ink-muted hover:text-lab-ink'
              }`}
            >
              Plain text
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleVoice}
            aria-pressed={voiceEnabled}
            aria-label={voiceEnabled ? 'Mute spoken replies' : 'Speak replies aloud'}
            title={voiceEnabled ? 'Spoken replies on' : 'Spoken replies muted'}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-md border transition-colors cursor-pointer shrink-0 ${
              voiceEnabled
                ? 'bg-accent-soft text-accent border-accent/30'
                : 'bg-lab-surface text-lab-ink-muted border-lab-border hover:text-lab-ink'
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearConversation}
              aria-label="Reset conversation"
              title="Reset conversation"
              className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-lab-border text-lab-ink-muted hover:text-lab-ink hover:bg-lab-subtle transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Transcript */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {messages.length === 0 ? (
          <div className="py-10 max-w-md">
            <p className="text-base font-medium text-lab-ink mb-1.5">
              Ready to drive your micro:bit.
            </p>
            <p className="text-sm text-lab-ink-muted leading-relaxed">
              Ask Jarvis a question, trigger Button A on the board to report room temperature, or
              pick a quick command below. Short replies scroll directly across the 5×5 LED matrix.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-lab-border">
            {messages.map((msg) => {
              const actionSummary = (msg.actions ?? [])
                .map((act) => {
                  if (act.type === 'show_icon') return `ICON:${act.icon}`;
                  if (act.type === 'set_pin') return `PIN:${act.pin}:${act.state}`;
                  if (act.type === 'play_tone') return `TONE:${act.tone}`;
                  if (act.type === 'read_sensor') {
                    return `${act.sensor.toUpperCase()}:${act.value}${act.unit}`;
                  }
                  return '';
                })
                .filter(Boolean)
                .join(' · ');

              return (
                <article key={msg.id} className="py-3.5 first:pt-1 last:pb-2">
                  <div className="flex items-baseline justify-between gap-3 mb-1">
                    <span
                      className={`text-xs font-semibold ${
                        msg.role === 'error'
                          ? 'text-red-700'
                          : msg.role === 'assistant'
                            ? 'text-accent'
                            : 'text-lab-ink-muted'
                      }`}
                    >
                      {msg.role === 'user' ? 'You' : msg.role === 'error' ? 'Connection issue' : 'Jarvis'}
                      {msg.trigger && msg.role === 'user' && msg.trigger !== 'text' ? (
                        <span className="font-normal text-lab-ink-subtle ml-1.5">
                          · {msg.trigger.replace('-', ' ')}
                        </span>
                      ) : null}
                    </span>
                    <time className="text-[11px] font-mono text-lab-ink-subtle tabular-nums shrink-0">
                      {msg.timestamp}
                    </time>
                  </div>

                  <p
                    className={`text-sm leading-relaxed ${
                      msg.role === 'error' ? 'text-red-700' : 'text-lab-ink'
                    }`}
                  >
                    {msg.text}
                  </p>

                  {actionSummary && (
                    <p className="mt-1.5 text-[11px] font-mono text-lab-ink-subtle">
                      Hardware: {actionSummary}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {sending && (
          <div className="py-3 text-xs font-mono text-lab-ink-subtle" aria-live="polite">
            Waiting for Jarvis reply...
          </div>
        )}
        <div ref={listEndRef} />
      </div>

      {/* Quick prompt row */}
      <div className="px-5 py-2.5 border-t border-lab-border bg-lab-bg/60 flex flex-wrap items-center gap-2">
        {QUICK_PROMPTS.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={sending}
            onClick={() => onSend(item.prompt, 'preset')}
            className="px-2.5 py-1 text-xs font-medium text-lab-ink-muted bg-lab-surface border border-lab-border rounded-md hover:text-lab-ink hover:border-lab-border-strong disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="px-5 py-3.5 border-t border-lab-border bg-lab-surface flex flex-col gap-2"
      >
        <div className="flex items-center gap-2">
          <label htmlFor="jarvis-prompt" className="sr-only">
            Message Jarvis
          </label>
          <input
            id="jarvis-prompt"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask Jarvis or control the micro:bit..."
            disabled={sending}
            maxLength={800}
            className="flex-1 min-w-0 h-10 px-3 text-sm bg-lab-bg border border-lab-border rounded-md text-lab-ink placeholder:text-lab-ink-subtle focus:bg-lab-surface focus:border-accent focus:outline-none"
          />

          <button
            type="button"
            onClick={toggleListen}
            disabled={!speechSupported || sending}
            aria-label={listening ? 'Stop listening' : 'Listen with microphone'}
            title={
              speechSupported
                ? listening
                  ? 'Listening... click to stop'
                  : 'Speak command'
                : 'Voice input requires Chrome or Edge'
            }
            className={`inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
              listening
                ? 'bg-red-50 text-red-700 border-red-300'
                : 'bg-lab-surface text-lab-ink border-lab-border hover:bg-lab-subtle'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span className="hidden sm:inline">{listening ? 'Stop' : 'Listen'}</span>
          </button>

          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            Send
          </button>
        </div>

        {speechNote && <p className="text-xs text-amber-700">{speechNote}</p>}
      </form>
    </section>
  );
}
