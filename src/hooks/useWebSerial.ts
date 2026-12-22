import { useCallback, useRef, useState } from 'react';
import type { BaudRate } from '../types/jarvis';

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

interface SerialNavigatorLike {
  serial?: {
    requestPort(options?: { filters?: Array<{ usbVendorId?: number }> }): Promise<SerialPortLike>;
  };
}

interface UseWebSerialOptions {
  baudRate: BaudRate;
  onLineReceived: (line: string) => void;
  onSystemEvent: (message: string) => void;
}

export function useWebSerial({ baudRate, onLineReceived, onSystemEvent }: UseWebSerialOptions) {
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [portLabel, setPortLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const portRef = useRef<SerialPortLike | null>(null);
  const readerRef = useRef<ReadableStreamDefaultReader<string> | null>(null);
  const writerRef = useRef<WritableStreamDefaultWriter<string> | null>(null);
  const readableClosedRef = useRef<Promise<void> | null>(null);
  const writableClosedRef = useRef<Promise<void> | null>(null);
  const onLineRef = useRef(onLineReceived);
  const onSystemRef = useRef(onSystemEvent);

  onLineRef.current = onLineReceived;
  onSystemRef.current = onSystemEvent;

  const isSupported =
    typeof navigator !== 'undefined' &&
    Boolean((navigator as unknown as SerialNavigatorLike).serial);

  const disconnect = useCallback(async () => {
    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
        if (readableClosedRef.current) {
          await readableClosedRef.current.catch(() => {});
        }
        readerRef.current = null;
      }
      if (writerRef.current) {
        await writerRef.current.close();
        if (writableClosedRef.current) {
          await writableClosedRef.current.catch(() => {});
        }
        writerRef.current = null;
      }
      if (portRef.current) {
        await portRef.current.close();
        portRef.current = null;
      }
    } catch {
      // Port may already be unplugged
    } finally {
      setConnected(false);
      setPortLabel(null);
      onSystemRef.current('USB serial disconnected. Switched to simulator mode.');
    }
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    const nav = navigator as unknown as SerialNavigatorLike;
    if (!nav.serial) {
      const msg =
        'Web Serial is not supported in this browser. Use Chrome or Edge for direct USB, or download jarvis.py in Code & Setup.';
      setError(msg);
      onSystemRef.current(msg);
      return;
    }

    setConnecting(true);
    try {
      const port = await nav.serial.requestPort({
        filters: [{ usbVendorId: 0x0d28 }], // ARM mbed / BBC micro:bit
      });
      await port.open({ baudRate });
      portRef.current = port;

      const info = port.getInfo?.();
      const label = info?.usbVendorId === 0x0d28 ? 'BBC micro:bit (USB)' : 'USB Serial Device';
      setPortLabel(label);

      if (port.writable) {
        const textEncoder = new TextEncoderStream();
        writableClosedRef.current = textEncoder.readable.pipeTo(port.writable as unknown as WritableStream<BufferSource>);
        writerRef.current = textEncoder.writable.getWriter();
      }

      if (port.readable) {
        const textDecoder = new TextDecoderStream();
        readableClosedRef.current = (port.readable as unknown as ReadableStream<BufferSource>).pipeTo(textDecoder.writable);
        const reader = textDecoder.readable.getReader();
        readerRef.current = reader;

        void (async () => {
          let buffer = '';
          try {
            while (true) {
              const { value, done } = await reader.read();
              if (done) break;
              if (!value) continue;
              buffer += value;
              const lines = buffer.split(/\r?\n/);
              buffer = lines.pop() ?? '';
              for (const line of lines) {
                const trimmed = line.trim();
                if (trimmed) {
                  onLineRef.current(trimmed);
                }
              }
            }
          } catch {
            // Stream closed on disconnect
          }
        })();
      }

      setConnected(true);
      onSystemRef.current(`Connected to ${label} at ${baudRate} baud.`);
    } catch (err) {
      const errorName = (err as { name?: string })?.name;
      if (errorName === 'NotFoundError') {
        onSystemRef.current('USB device picker canceled. Remaining in simulator mode.');
      } else {
        const msg = (err as { message?: string })?.message || 'Unable to open USB serial port.';
        setError(msg);
        onSystemRef.current(`Connection failed: ${msg}`);
      }
      setConnected(false);
    } finally {
      setConnecting(false);
    }
  }, [baudRate]);

  const writeLine = useCallback(async (line: string) => {
    const writer = writerRef.current;
    if (!writer) return false;
    try {
      const clean = line.replace(/[\r\n]+/g, ' ').trim();
      await writer.write(`${clean}\n`);
      return true;
    } catch {
      onSystemRef.current('Failed to write frame to USB serial port.');
      return false;
    }
  }, []);

  return {
    isSupported,
    connected,
    connecting,
    portLabel,
    error,
    clearError: () => setError(null),
    connect,
    disconnect,
    writeLine,
  };
}
