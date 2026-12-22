export type AppTab = 'workbench' | 'camera' | 'serial' | 'code' | 'history';

export type ProtocolMode = 'command' | 'plain';

export type ReplyMode = 'led-short' | 'detailed';

export type BaudRate = 9600 | 115200;

export type MicrobitIconName =
  | 'HEART'
  | 'HAPPY'
  | 'SAD'
  | 'CHECK'
  | 'ALERT'
  | 'SKULL'
  | 'NO'
  | 'SURPRISED'
  | 'CONFUSED'
  | 'STAR'
  | 'DIAMOND'
  | 'HOUSE'
  | 'ARROW_UP'
  | 'ARROW_DOWN'
  | 'CLEAR';

export type MicrobitPin = 'P0' | 'P1' | 'P2';

export type MicrobitTone = 'OK' | 'ALERT' | 'BOOT' | 'CHIME' | 'ERROR' | 'HAPPY';

export interface PinStates {
  P0: boolean;
  P1: boolean;
  P2: boolean;
}

export interface SensorReadings {
  temperatureC: number;
  lightLevel: number;
  lastEvent: string | null;
  lastUpdatedAt: string | null;
}

export type JarvisHardwareAction =
  | { type: 'show_icon'; icon: MicrobitIconName }
  | { type: 'set_pin'; pin: MicrobitPin; state: 0 | 1 }
  | { type: 'play_tone'; tone: MicrobitTone }
  | { type: 'read_sensor'; sensor: 'temperature' | 'light'; value: number; unit: string };

export interface SerialEntry {
  id: string;
  direction: 'tx' | 'rx' | 'system';
  data: string;
  timestamp: string;
  source: 'usb' | 'simulator' | 'jarvis' | 'manual';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  ledText?: string;
  timestamp: string;
  trigger?: 'text' | 'voice' | 'camera' | 'button-a' | 'button-b' | 'button-ab' | 'logo' | 'shake' | 'preset';
  actions?: JarvisHardwareAction[];
  serialFramesSent?: string[];
  modelUsed?: string;
}

export interface ParsedSerialEvent {
  kind: 'temperature' | 'light' | 'button' | 'logo' | 'shake' | 'ack' | 'raw';
  value?: number;
  button?: 'A' | 'B' | 'AB';
  raw: string;
}
