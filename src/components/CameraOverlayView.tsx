import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Heart,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  countActiveLeds,
  MICROBIT_ICONS,
  sliceMatrixFrame,
  textToMatrixColumns,
} from '../lib/microbitProtocol';
import type {
  ChatMessage,
  MicrobitIconName,
  MicrobitPin,
  PinStates,
  SensorReadings,
} from '../types/jarvis';

interface CameraOverlayViewProps {
  connected: boolean;
  baudRate: number;
  activeIcon: MicrobitIconName;
  scrollText: string;
  scrollNonce: number;
  pins: PinStates;
  sensors: SensorReadings;
  messages: ChatMessage[];
  sending: boolean;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onHardwareTrigger: (event: 'button-a' | 'button-b' | 'button-ab' | 'logo' | 'shake') => void;
  onDirectIcon: (icon: MicrobitIconName) => void;
  onTogglePin: (pin: MicrobitPin) => void;
  onSend: (
    text: string,
    trigger?: ChatMessage['trigger'],
    imageData?: { base64: string; mimeType: string },
  ) => void;
}

const OVERLAY_ICONS: Array<{ name: MicrobitIconName; label: string; icon: typeof Heart }> = [
  { name: 'HEART', label: 'Heart', icon: Heart },
  { name: 'CHECK', label: 'Check', icon: Check },
  { name: 'ALERT', label: 'Alert', icon: AlertTriangle },
  { name: 'STAR', label: 'Star', icon: Sparkles },
  { name: 'CLEAR', label: 'Clear', icon: Eraser },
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

export function CameraOverlayView({
  connected,
  baudRate,
  activeIcon,
  scrollText,
  scrollNonce,
  pins,
  sensors,
  messages,
  sending,
  voiceEnabled,
  onToggleVoice,
  onHardwareTrigger,
  onDirectIcon,
  onTogglePin,
  onSend,
}: CameraOverlayViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrored, setMirrored] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [draft, setDraft] = useState('');
  const [scrollOffset, setScrollOffset] = useState<number | null>(null);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition,
    );

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (targetFacing: 'user' | 'environment' = facingMode) => {
      setCameraError(null);
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Camera access is unavailable in this browser or context. You can still test all overlaid controls here.',
        );
        return;
      }

      setStarting(true);
      stopCamera();

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: targetFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
        setFacingMode(targetFacing);
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            'Camera permission was denied. Allow camera access in your browser address bar and try again.',
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError(
            'No camera device was detected. All overlaid micro:bit controls remain active on the preview frame.',
          );
        } else {
          setCameraError('Could not start the camera stream. Try again or check device permissions.');
        }
      } finally {
        setStarting(false);
      }
    },
    [facingMode, stopCamera],
  );

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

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

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant' || messages[i].role === 'error') {
        return messages[i];
      }
    }
    return null;
  }, [messages]);

  const captureFrame = useCallback((): { base64: string; mimeType: string } | null => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!cameraActive || !video || !canvas || !video.videoWidth || !video.videoHeight) {
      return null;
    }

    const maxWidth = 640;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (mirrored && facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    setCaptureFlash(true);
    window.setTimeout(() => setCaptureFlash(false), 180);

    return {
      base64: dataUrl,
      mimeType: 'image/jpeg',
    };
  }, [cameraActive, mirrored, facingMode]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    const trimmed = draft.trim();
    const frame = cameraActive ? captureFrame() : null;
    if (!trimmed && !frame) return;
    setDraft('');
    onSend(
      trimmed || 'Briefly comment on what is in front of my camera.',
      frame ? 'camera' : 'text',
      frame ?? undefined,
    );
  };

  const handleCaptureAsk = () => {
    if (sending || !cameraActive) return;
    const frame = captureFrame();
    if (!frame) return;
    const prompt = draft.trim() || 'What do you see in front of the camera? React briefly.';
    setDraft('');
    onSend(prompt, 'camera', frame);
  };

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const handleToggleDictation = () => {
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
      setSpeechNote('Dictation requires Chrome or Edge.');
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
          const frame = cameraActive ? captureFrame() : null;
          onSend(transcript, frame ? 'camera' : 'voice', frame ?? undefined);
        }
      };
      recognition.onerror = () => {
        setSpeechNote('Microphone dictation stopped or permission was denied.');
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setSpeechNote('Could not start microphone dictation.');
      setListening(false);
    }
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setMirrored(nextFacing === 'user');
    if (cameraActive) {
      void startCamera(nextFacing);
    }
  };

  const activePinNames = (['P0', 'P1', 'P2'] as MicrobitPin[]).filter((p) => pins[p]);

  return (
    <section aria-label="Camera overlay controls" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-lab-ink">Camera Overlay</h1>
          <p className="text-sm text-lab-ink-muted mt-0.5">
            Float live micro:bit LED, button, pin, and Jarvis controls directly over your camera feed.
          </p>
        </div>

        {cameraActive && (
          <button
            type="button"
            onClick={stopCamera}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 bg-lab-surface text-lab-ink border border-lab-border-strong hover:bg-lab-subtle"
          >
            <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
            Stop camera
          </button>
        )}
      </div>

      {/* Camera stage with overlaid HUD */}
      <div
        data-testid="camera-stage"
        data-camera-active={cameraActive ? 'true' : 'false'}
        data-hud-visible={showHud ? 'true' : 'false'}
        data-icon={activeIcon}
        data-active-leds={activeLedCount}
        className="relative w-full min-h-[540px] lg:h-[640px] rounded-xl overflow-hidden bg-[#10141a] border border-pcb-edge select-none"
      >
        {/* Video feed */}
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
            cameraActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
          } ${mirrored ? 'scale-x-[-1]' : ''}`}
        />

        {/* Hidden capture canvas for multimodal Gemini frames */}
        <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

        {/* Subtle calibration grid backdrop when camera is off */}
        {!cameraActive && (
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 42%, rgba(30, 58, 95, 0.35), rgba(11, 15, 22, 0.96) 72%), linear-gradient(rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.08) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 40px 40px, 40px 40px',
            }}
          />
        )}

        {/* Measured scrim overlays for guaranteed text legibility over live video */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/80 pointer-events-none"
        />

        {/* Capture flash feedback */}
        {captureFlash && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-white/35 pointer-events-none transition-opacity"
          />
        )}

        {/* Top bar overlaid on camera */}
        <div
          className={`relative z-10 flex flex-wrap items-center gap-2 p-4 ${
            showHud ? 'justify-between' : 'justify-end'
          }`}
        >
          {showHud && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-white/95 tabular-nums bg-black/45 backdrop-blur-md border border-white/15 rounded-md px-3 py-1.5">
              <span>{cameraActive ? '● Camera live' : '○ Camera standby'}</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span>{connected ? 'USB' : 'Simulator'}</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span>{baudRate} baud</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span>{sensors.temperatureC.toFixed(1)} °C</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span>Light {sensors.lightLevel}</span>
              <span className="text-white/40" aria-hidden="true">·</span>
              <span>Pins: {activePinNames.length ? activePinNames.join(', ') : 'Low'}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            {showHud && (
              <>
                <button
                  type="button"
                  onClick={handleFlipCamera}
                  aria-label="Switch front or rear camera"
                  title="Switch camera"
                  className="inline-flex items-center justify-center h-8 w-8 rounded-md bg-black/50 backdrop-blur-md border border-white/15 text-white hover:bg-black/70 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setMirrored((m) => !m)}
                  aria-pressed={mirrored}
                  aria-label={mirrored ? 'Disable mirror view' : 'Mirror camera view'}
                  title={mirrored ? 'Mirror on' : 'Mirror off'}
                  className={`inline-flex items-center justify-center h-8 w-8 rounded-md backdrop-blur-md border transition-colors cursor-pointer ${
                    mirrored
                      ? 'bg-accent/85 border-sky-300/40 text-white'
                      : 'bg-black/50 border-white/15 text-white hover:bg-black/70'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </>
            )}

            {/* Always-visible Dictation button */}
            <button
              type="button"
              onClick={handleToggleDictation}
              disabled={sending}
              aria-pressed={listening}
              aria-label={listening ? 'Stop dictation' : 'Start voice dictation'}
              title={
                speechSupported
                  ? listening
                    ? 'Listening... click to stop'
                    : 'Dictate command to Jarvis'
                  : 'Dictation requires Chrome or Edge'
              }
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md backdrop-blur-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                listening
                  ? 'bg-red-600/85 border-red-300/50 text-white'
                  : 'bg-black/55 border-white/20 text-white hover:bg-black/75'
              }`}
            >
              {listening ? (
                <>
                  <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dictate</span>
                </>
              )}
            </button>

            {/* Always-visible Sound button */}
            <button
              type="button"
              onClick={onToggleVoice}
              aria-pressed={voiceEnabled}
              aria-label={voiceEnabled ? 'Mute sound' : 'Turn sound on'}
              title={voiceEnabled ? 'Sound on' : 'Sound muted'}
              className={`inline-flex items-center justify-center h-8 w-8 rounded-md backdrop-blur-md border transition-colors cursor-pointer ${
                voiceEnabled
                  ? 'bg-accent/85 border-sky-300/40 text-white'
                  : 'bg-black/55 border-white/20 text-white hover:bg-black/75'
              }`}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            {/* Always-visible Hide/Show HUD toggle */}
            <button
              type="button"
              onClick={() => setShowHud((v) => !v)}
              aria-pressed={!showHud}
              aria-label={showHud ? 'Hide overlaid controls' : 'Show overlaid controls'}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md bg-black/55 backdrop-blur-md border border-white/20 text-xs font-medium text-white hover:bg-black/75 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {showHud ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  Hide HUD
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  Show HUD
                </>
              )}
            </button>
          </div>
        </div>

        {speechNote && (
          <div className="relative z-10 flex justify-end px-4 -mt-2">
            <p className="text-xs text-amber-200 bg-black/65 border border-white/15 rounded px-2.5 py-1">
              {speechNote}
            </p>
          </div>
        )}

        {/* Center standby prompt when camera is inactive and HUD is visible */}
        {!cameraActive && showHud && (
          <div className="relative z-10 flex flex-col items-center justify-center text-center px-6 py-8 md:py-16 pointer-events-none">
            <div className="max-w-sm pointer-events-auto flex flex-col items-center gap-3">
              <p className="text-sm font-medium text-white">
                Previewing camera overlay layout
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {cameraError ||
                  'Start your camera to layer live micro:bit LED indicators, button triggers, pin switches, and Jarvis vision controls over your video feed.'}
              </p>
              <button
                type="button"
                onClick={() => void startCamera()}
                disabled={starting}
                className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                {starting ? 'Starting camera...' : 'Enable camera'}
              </button>
            </div>
          </div>
        )}

        {/* Overlaid Left & Right Hardware Control Rails */}
        {showHud && (
          <>
            {/* Left Overlay Rail: Mini 5x5 LED matrix + Board buttons */}
            <aside
              aria-label="Overlaid micro:bit display and buttons"
              className="relative md:absolute md:left-4 md:top-1/2 md:-translate-y-1/2 z-10 mx-4 md:mx-0 mb-3 md:mb-0 w-auto md:w-[176px] bg-black/55 backdrop-blur-md border border-white/15 rounded-xl p-3 flex md:flex-col items-center justify-between md:justify-start gap-3 text-white"
            >
              <div className="flex flex-col items-center gap-1.5 w-[108px] md:w-full shrink-0">
                <div className="w-full flex items-center justify-between text-[10px] font-mono text-white/75">
                  <span>{activeIcon}</span>
                  <span className="tabular-nums">{activeLedCount}/25</span>
                </div>
                <div
                  className="w-full aspect-square rounded-md bg-black/70 border border-white/15 p-2 grid grid-cols-5 grid-rows-5 gap-1.5"
                  role="img"
                  aria-label={`Overlaid 5 by 5 LED matrix showing ${activeIcon.toLowerCase()} icon`}
                >
                  {displayedMatrix.map((row, rowIndex) =>
                    row.map((cell, colIndex) => (
                      <div
                        key={`${rowIndex}-${colIndex}`}
                        className={`rounded-[2px] ${
                          cell > 0
                            ? 'bg-led-on shadow-[0_0_8px_rgba(255,59,48,0.85)]'
                            : 'bg-white/10'
                        }`}
                      />
                    )),
                  )}
                </div>
              </div>

              <div className="flex-1 md:flex-none w-full grid grid-cols-3 md:grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onHardwareTrigger('button-a')}
                  aria-label="Overlay Button A temperature trigger"
                  className="h-10 md:h-9 px-2 rounded-md bg-white/10 border border-white/15 hover:bg-white/20 text-xs font-mono font-semibold text-white cursor-pointer transition-colors whitespace-nowrap"
                >
                  A Temp
                </button>
                <button
                  type="button"
                  onClick={() => onHardwareTrigger('button-b')}
                  aria-label="Overlay Button B light trigger"
                  className="h-10 md:h-9 px-2 rounded-md bg-white/10 border border-white/15 hover:bg-white/20 text-xs font-mono font-semibold text-white cursor-pointer transition-colors whitespace-nowrap"
                >
                  B Light
                </button>
                <button
                  type="button"
                  onClick={() => onHardwareTrigger('shake')}
                  aria-label="Overlay Shake trigger"
                  className="md:col-span-2 inline-flex items-center justify-center gap-1.5 h-10 md:h-9 px-2 rounded-md bg-white/10 border border-white/15 hover:bg-white/20 text-xs font-mono text-white cursor-pointer transition-colors whitespace-nowrap"
                >
                  <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                  Shake
                </button>
              </div>
            </aside>

            {/* Right Overlay Rail: Quick Icons & Edge Connector Pins */}
            <aside
              aria-label="Overlaid LED icon and pin controls"
              className="relative md:absolute md:right-4 md:top-1/2 md:-translate-y-1/2 z-10 mx-4 md:mx-0 mb-3 md:mb-0 w-auto md:w-[148px] bg-black/55 backdrop-blur-md border border-white/15 rounded-xl p-3 flex flex-col gap-3 text-white"
            >
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-white/75">LED icons</span>
                <div className="grid grid-cols-5 md:grid-cols-1 gap-1.5">
                  {OVERLAY_ICONS.map(({ name, label, icon: Icon }) => {
                    const selected = activeIcon === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => onDirectIcon(name)}
                        aria-pressed={selected}
                        aria-label={`Overlay icon ${label}`}
                        className={`inline-flex items-center justify-center md:justify-start gap-2 h-9 px-2.5 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          selected
                            ? 'bg-accent border-sky-300/40 text-white'
                            : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="hidden md:inline">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/15 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-white/75">Edge pins</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['P0', 'P1', 'P2'] as MicrobitPin[]).map((pin) => {
                    const isHigh = pins[pin];
                    return (
                      <button
                        key={pin}
                        type="button"
                        onClick={() => onTogglePin(pin)}
                        aria-pressed={isHigh}
                        aria-label={`Overlay toggle pin ${pin} ${isHigh ? 'off' : 'on'}`}
                        className={`h-9 rounded-md border font-mono text-xs font-semibold transition-colors cursor-pointer ${
                          isHigh
                            ? 'bg-gold-bright text-pcb border-amber-200'
                            : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                        }`}
                      >
                        {pin}
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Bottom Overlay: Jarvis reply line + command composer */}
            <div className="relative md:absolute md:inset-x-4 md:bottom-4 z-10 px-4 pb-4 md:p-0 flex flex-col gap-2 max-w-2xl md:mx-auto">
              {(sending || lastAssistantMessage) && (
                <div
                  aria-live="polite"
                  className="bg-black/60 backdrop-blur-md border border-white/15 rounded-lg px-3.5 py-2 text-xs text-white"
                >
                  {sending ? (
                    <span className="font-mono text-white/80">Analyzing frame and command...</span>
                  ) : lastAssistantMessage ? (
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span
                        className={
                          lastAssistantMessage.role === 'error' ? 'text-red-300' : 'text-white'
                        }
                      >
                        <strong className="font-semibold mr-1.5">
                          {lastAssistantMessage.role === 'error' ? 'Error:' : 'Jarvis:'}
                        </strong>
                        {lastAssistantMessage.text}
                      </span>
                      {lastAssistantMessage.actions && lastAssistantMessage.actions.length > 0 && (
                        <span className="font-mono text-[11px] text-white/70">
                          {lastAssistantMessage.actions
                            .map((act) => {
                              if (act.type === 'show_icon') return `ICON:${act.icon}`;
                              if (act.type === 'set_pin') return `PIN:${act.pin}:${act.state}`;
                              if (act.type === 'play_tone') return `TONE:${act.tone}`;
                              return `${act.sensor.toUpperCase()}:${act.value}${act.unit}`;
                            })
                            .join(' · ')}
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-2 bg-black/60 backdrop-blur-md border border-white/20 rounded-lg p-2"
              >
                <label htmlFor="camera-jarvis-input" className="sr-only">
                  Ask Jarvis over camera
                </label>
                <input
                  id="camera-jarvis-input"
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  disabled={sending}
                  maxLength={800}
                  placeholder={
                    cameraActive
                      ? 'Ask Jarvis about this camera view...'
                      : 'Ask Jarvis or control the micro:bit...'
                  }
                  className="flex-1 min-w-0 h-9 px-3 text-sm bg-white/10 border border-white/15 rounded-md text-white placeholder:text-white/60 focus:bg-white/15 focus:border-sky-300/70 focus:outline-none"
                />

                {cameraActive && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleCaptureAsk}
                    className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-white bg-white/15 border border-white/20 hover:bg-white/25 rounded-md disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Capture</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={sending || (!draft.trim() && !cameraActive)}
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-md disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  Send
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
