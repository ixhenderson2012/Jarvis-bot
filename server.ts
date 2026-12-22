import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const VALID_ICONS = [
  'HEART',
  'HAPPY',
  'SAD',
  'CHECK',
  'ALERT',
  'SKULL',
  'NO',
  'SURPRISED',
  'CONFUSED',
  'STAR',
  'DIAMOND',
  'HOUSE',
  'ARROW_UP',
  'ARROW_DOWN',
  'CLEAR',
];

const VALID_PINS = ['P0', 'P1', 'P2'];
const VALID_TONES = ['OK', 'ALERT', 'BOOT', 'CHIME', 'ERROR', 'HAPPY'];

const JARVIS_TOOLS = [
  {
    type: 'function' as const,
    name: 'show_icon',
    description:
      'Display a crisp 5x5 LED icon on the BBC micro:bit matrix alongside the spoken/scrolling reply.',
    parameters: {
      type: 'object',
      properties: {
        icon: {
          type: 'string',
          description: `One of: ${VALID_ICONS.join(', ')}.`,
          enum: VALID_ICONS,
        },
      },
      required: ['icon'],
    },
  },
  {
    type: 'function' as const,
    name: 'set_pin',
    description:
      'Set a BBC micro:bit edge connector pin HIGH (1 / on) or LOW (0 / off) to control external LEDs, buzzers, or relays.',
    parameters: {
      type: 'object',
      properties: {
        pin: {
          type: 'string',
          description: 'Pin name on the edge connector: P0, P1, or P2.',
          enum: VALID_PINS,
        },
        state: {
          type: 'integer',
          description: '1 for HIGH/ON, 0 for LOW/OFF.',
          enum: [0, 1],
        },
      },
      required: ['pin', 'state'],
    },
  },
  {
    type: 'function' as const,
    name: 'play_tone',
    description: 'Play a brief chime or alert tone on the micro:bit v2 built-in speaker.',
    parameters: {
      type: 'object',
      properties: {
        tone: {
          type: 'string',
          description: `One of: ${VALID_TONES.join(', ')}.`,
          enum: VALID_TONES,
        },
      },
      required: ['tone'],
    },
  },
  {
    type: 'function' as const,
    name: 'read_sensor',
    description:
      'Read the live temperature (Celsius) or ambient light level (0-255) reported by the connected BBC micro:bit or simulator.',
    parameters: {
      type: 'object',
      properties: {
        sensor: {
          type: 'string',
          description: 'Sensor to read: temperature or light.',
          enum: ['temperature', 'light'],
        },
      },
      required: ['sensor'],
    },
  },
];

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function cleanReplyText(input: string): string {
  return input
    .replace(/[\r\n]+/g, ' ')
    .replace(/[*_`~#>]/g, '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncateLedText(input: string, maxWords: number): string {
  const ascii = cleanReplyText(input).replace(/[^\x20-\x7E]/g, '').trim();
  if (!ascii) return '';
  const words = ascii.split(' ');
  if (words.length <= maxWords) return ascii;
  return words.slice(0, maxWords).join(' ');
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string; error?: { message?: string; code?: number } };
  const rawMessage =
    errorObj?.error?.message ||
    errorObj?.message ||
    'Unable to reach Gemini right now.';
  const status = Number(errorObj?.status || errorObj?.error?.code) || 500;

  if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status: 403,
      message: 'Check your Gemini API key in Settings > Secrets and try again.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      message: 'Gemini quota reached. Try again shortly or check your API plan in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

interface ActionResult {
  type: 'show_icon' | 'set_pin' | 'play_tone' | 'read_sensor';
  icon?: string;
  pin?: string;
  state?: 0 | 1;
  tone?: string;
  sensor?: 'temperature' | 'light';
  value?: number;
  unit?: string;
}

interface JarvisRequestBody {
  message?: unknown;
  replyMode?: unknown;
  protocolMode?: unknown;
  connected?: unknown;
  imageBase64?: unknown;
  imageMimeType?: unknown;
  sensors?: {
    temperatureC?: unknown;
    lightLevel?: unknown;
  };
  pins?: {
    P0?: unknown;
    P1?: unknown;
    P2?: unknown;
  };
  history?: Array<{ role?: string; text?: string }>;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      model: MODEL_NAME,
      configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/jarvis', async (req, res) => {
    const body = (req.body ?? {}) as JarvisRequestBody;
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    const imageBase64 =
      typeof body.imageBase64 === 'string'
        ? body.imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim()
        : '';
    const imageMimeType =
      typeof body.imageMimeType === 'string' && /^image\/(jpeg|jpg|png|webp)$/i.test(body.imageMimeType)
        ? body.imageMimeType.toLowerCase().replace('jpg', 'jpeg')
        : 'image/jpeg';

    if (!rawMessage && !imageBase64) {
      res.status(400).json({ error: 'Please enter a message or capture a camera frame for Jarvis.' });
      return;
    }

    const effectiveMessage = rawMessage || 'Briefly describe what you see in front of the camera.';

    if (effectiveMessage.length > 800) {
      res.status(400).json({ error: 'Message must be 800 characters or fewer.' });
      return;
    }

    if (imageBase64 && imageBase64.length > 3_500_000) {
      res.status(400).json({ error: 'Captured image frame is too large. Please try again.' });
      return;
    }

    const ai = createAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const replyMode = body.replyMode === 'detailed' ? 'detailed' : 'led-short';
    const protocolMode = body.protocolMode === 'plain' ? 'plain' : 'command';
    const temperatureC = Number.isFinite(Number(body.sensors?.temperatureC))
      ? Math.round(Number(body.sensors?.temperatureC) * 10) / 10
      : 23;
    const lightLevel = Number.isFinite(Number(body.sensors?.lightLevel))
      ? Math.max(0, Math.min(255, Math.round(Number(body.sensors?.lightLevel))))
      : 140;
    const pins = {
      P0: Boolean(body.pins?.P0),
      P1: Boolean(body.pins?.P1),
      P2: Boolean(body.pins?.P2),
    };
    const connectionLabel = body.connected ? 'physical USB micro:bit' : 'virtual micro:bit simulator';

    const recentHistory = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter(
            (item): item is { role: string; text: string } =>
              Boolean(item && typeof item.role === 'string' && typeof item.text === 'string'),
          )
          .map((item) => `${item.role === 'user' ? 'User' : 'Jarvis'}: ${item.text.slice(0, 200)}`)
          .join('\n')
      : '';

    const systemInstruction = [
      `You are Jarvis, a crisp, composed British AI assistant connected to a BBC micro:bit (${connectionLabel}).`,
      replyMode === 'led-short'
        ? 'CRITICAL: Keep your final reply strictly under 8 words so it scrolls cleanly on the 5x5 LED matrix. Plain text only, no markdown, no emojis.'
        : 'Keep your final reply concise (1-2 clear sentences max, plain text only, no markdown, no emojis).',
      `Current pin states: P0=${pins.P0 ? 'ON' : 'OFF'}, P1=${pins.P1 ? 'ON' : 'OFF'}, P2=${pins.P2 ? 'ON' : 'OFF'}.`,
      protocolMode === 'command'
        ? 'Use the provided micro:bit tools whenever the user asks to display an icon, toggle a pin, play a sound, check temperature/light, or express emotion.'
        : 'You may still call read_sensor for live temperature or light readings when asked, and keep the reply plain text under 8 words.',
      recentHistory ? `Recent context:\n${recentHistory}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const executedActions: ActionResult[] = [];
    const activeTools =
      protocolMode === 'plain'
        ? JARVIS_TOOLS.filter((tool) => tool.name === 'read_sensor')
        : JARVIS_TOOLS;

    const initialInput = imageBase64
      ? [
          {
            type: 'image' as const,
            mime_type: imageMimeType,
            data: imageBase64,
          },
          {
            type: 'text' as const,
            text: effectiveMessage,
          },
        ]
      : effectiveMessage;

    try {
      const interaction1 = await ai.interactions.create({
        model: MODEL_NAME,
        input: initialInput,
        system_instruction: systemInstruction,
        tools: activeTools,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is { type: 'function_call'; id: string; name: string; arguments: Record<string, unknown> } =>
          step.type === 'function_call',
      );

      let finalText = interaction1.output_text ?? '';

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          let toolResult: Record<string, unknown> = { status: 'ignored' };

          if (call.name === 'show_icon') {
            const candidate = String(args.icon ?? '').toUpperCase();
            if (VALID_ICONS.includes(candidate)) {
              executedActions.push({ type: 'show_icon', icon: candidate });
              toolResult = { status: 'ok', icon: candidate };
            } else {
              toolResult = { status: 'error', error: `Unsupported icon: ${candidate}` };
            }
          } else if (call.name === 'set_pin') {
            const pin = String(args.pin ?? '').toUpperCase();
            const state = Number(args.state) === 1 ? 1 : 0;
            if (VALID_PINS.includes(pin)) {
              executedActions.push({ type: 'set_pin', pin, state });
              toolResult = { status: 'ok', pin, state };
            } else {
              toolResult = { status: 'error', error: `Unsupported pin: ${pin}` };
            }
          } else if (call.name === 'play_tone') {
            const tone = String(args.tone ?? '').toUpperCase();
            if (VALID_TONES.includes(tone)) {
              executedActions.push({ type: 'play_tone', tone });
              toolResult = { status: 'ok', tone };
            } else {
              toolResult = { status: 'error', error: `Unsupported tone: ${tone}` };
            }
          } else if (call.name === 'read_sensor') {
            const sensor = String(args.sensor ?? '').toLowerCase();
            if (sensor === 'temperature') {
              executedActions.push({
                type: 'read_sensor',
                sensor: 'temperature',
                value: temperatureC,
                unit: 'C',
              });
              toolResult = { sensor: 'temperature', value: temperatureC, unit: 'C' };
            } else if (sensor === 'light') {
              executedActions.push({
                type: 'read_sensor',
                sensor: 'light',
                value: lightLevel,
                unit: '/255',
              });
              toolResult = { sensor: 'light', value: lightLevel, unit: '/255' };
            } else {
              toolResult = { status: 'error', error: `Unknown sensor: ${sensor}` };
            }
          }

          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify(toolResult),
          };
        });

        const userInputContent = imageBase64
          ? [
              { type: 'image' as const, mime_type: imageMimeType, data: imageBase64 },
              { type: 'text' as const, text: effectiveMessage },
            ]
          : [{ type: 'text' as const, text: effectiveMessage }];

        const interaction2 = await ai.interactions.create({
          model: MODEL_NAME,
          input: [
            { type: 'user_input', content: userInputContent },
            ...(interaction1.steps ?? []),
            ...resultSteps,
          ],
          system_instruction: systemInstruction,
          tools: activeTools,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });

        finalText = interaction2.output_text ?? finalText;
      }

      const cleaned = cleanReplyText(finalText) || 'Done, sir.';
      const reply = replyMode === 'led-short' ? truncateLedText(cleaned, 8) : cleaned;
      const ledText = truncateLedText(cleaned, 8);

      res.json({
        reply,
        ledText,
        actions: executedActions,
        model: MODEL_NAME,
      });
    } catch (err) {
      const { status, message } = extractErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Microbit Jarvis server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
