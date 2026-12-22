import type { BaudRate, ProtocolMode } from '../types/jarvis';

export function buildMakeCodeTemplate(baudRate: BaudRate, protocolMode: ProtocolMode): string {
  if (protocolMode === 'plain') {
    return `// Flash this in MakeCode for micro:bit (JavaScript tab)
// Plain text mode: displays every newline-terminated reply directly on the 5x5 matrix.

serial.redirectToUSB()
serial.setBaudRate(BaudRate.BaudRate${baudRate})
basic.showIcon(IconNames.Diamond)

input.onButtonPressed(Button.A, function () {
    serial.writeLine("TEMP:" + input.temperature())
    basic.showNumber(input.temperature())
})

input.onButtonPressed(Button.B, function () {
    serial.writeLine("LIGHT:" + input.lightLevel())
    basic.showIcon(IconNames.SmallSquare)
})

input.onGesture(Gesture.Shake, function () {
    serial.writeLine("SHAKE")
})

serial.onDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    let msg = serial.readUntil(serial.delimiters(Delimiters.NewLine)).trim()
    if (msg == "HEART") {
        basic.showIcon(IconNames.Heart)
    } else if (msg == "ALERT") {
        basic.showIcon(IconNames.No)
    } else if (msg == "OK" || msg == "CHECK") {
        basic.showIcon(IconNames.Yes)
    } else if (msg.length > 0) {
        basic.showString(msg, 75)
    }
})`;
  }

  return `// Flash this in MakeCode for micro:bit (JavaScript tab)
// Command protocol mode: supports ICON:, PIN:, TONE:, TEXT:, and sensor telemetry.

serial.redirectToUSB()
serial.setBaudRate(BaudRate.BaudRate${baudRate})
basic.showIcon(IconNames.Diamond)

input.onButtonPressed(Button.A, function () {
    serial.writeLine("TEMP:" + input.temperature())
})

input.onButtonPressed(Button.B, function () {
    serial.writeLine("LIGHT:" + input.lightLevel())
})

input.onButtonPressed(Button.AB, function () {
    serial.writeLine("BTN:AB")
})

input.onLogoEvent(TouchButtonEvent.Pressed, function () {
    serial.writeLine("LOGO")
})

input.onGesture(Gesture.Shake, function () {
    serial.writeLine("SHAKE")
})

function handleIcon(name: string) {
    if (name == "HEART") basic.showIcon(IconNames.Heart)
    else if (name == "HAPPY") basic.showIcon(IconNames.Happy)
    else if (name == "SAD") basic.showIcon(IconNames.Sad)
    else if (name == "CHECK") basic.showIcon(IconNames.Yes)
    else if (name == "ALERT") basic.showIcon(IconNames.Skull)
    else if (name == "SKULL") basic.showIcon(IconNames.Skull)
    else if (name == "NO") basic.showIcon(IconNames.No)
    else if (name == "SURPRISED") basic.showIcon(IconNames.Surprised)
    else if (name == "CONFUSED") basic.showIcon(IconNames.Confused)
    else if (name == "STAR") basic.showIcon(IconNames.Target)
    else if (name == "DIAMOND") basic.showIcon(IconNames.Diamond)
    else if (name == "HOUSE") basic.showIcon(IconNames.House)
    else if (name == "ARROW_UP") basic.showArrow(ArrowNames.North)
    else if (name == "ARROW_DOWN") basic.showArrow(ArrowNames.South)
    else if (name == "CLEAR") basic.clearScreen()
}

function handlePin(pinName: string, state: number) {
    let val = state == 1 ? 1 : 0
    if (pinName == "P0") pins.digitalWritePin(DigitalPin.P0, val)
    else if (pinName == "P1") pins.digitalWritePin(DigitalPin.P1, val)
    else if (pinName == "P2") pins.digitalWritePin(DigitalPin.P2, val)
}

function handleTone(tone: string) {
    if (tone == "OK") music.playTone(880, music.beat(BeatFraction.Eighth))
    else if (tone == "ALERT") music.playTone(330, music.beat(BeatFraction.Quarter))
    else if (tone == "HAPPY") music.playTone(1046, music.beat(BeatFraction.Eighth))
    else if (tone == "ERROR") music.playTone(196, music.beat(BeatFraction.Quarter))
    else music.playTone(659, music.beat(BeatFraction.Eighth))
}

serial.onDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    let line = serial.readUntil(serial.delimiters(Delimiters.NewLine)).trim()
    if (line.indexOf("ICON:") == 0) {
        handleIcon(line.substr(5))
    } else if (line.indexOf("PIN:") == 0) {
        let parts = line.substr(4).split(":")
        handlePin(parts[0], parseInt(parts[1]))
    } else if (line.indexOf("TONE:") == 0) {
        handleTone(line.substr(5))
    } else if (line.indexOf("TEXT:") == 0) {
        basic.showString(line.substr(5), 75)
    } else if (line.length > 0) {
        basic.showString(line, 75)
    }
    serial.writeLine("ACK:" + line)
})`;
}

export function buildPythonBridgeTemplate(baudRate: BaudRate, protocolMode: ProtocolMode): string {
  const modeHint =
    protocolMode === 'command'
      ? 'Use ICON:<NAME>, PIN:<P0|P1|P2>:<0|1>, TONE:<OK|ALERT>, or TEXT:<reply>.'
      : 'Reply in plain text under 8 words for the 5x5 LED matrix.';

  return `# jarvis.py — Local Python serial bridge for BBC micro:bit
# Install: pip install -U google-genai pyserial
# Export GEMINI_API_KEY in your shell environment before running.

import os
import sys
import time
import threading
import serial
from google import genai
from google.genai import types

PORT = os.environ.get("MICROBIT_PORT", "COM3")  # e.g. /dev/ttyACM0 on Linux/macOS
BAUD = ${baudRate}

def show_icon(icon: str) -> str:
    """Display a 5x5 LED icon: HEART, HAPPY, SAD, CHECK, ALERT, STAR, DIAMOND, CLEAR."""
    send_line(f"ICON:{icon.upper()}")
    return f"Displayed icon {icon.upper()}"

def set_pin(pin: str, state: int) -> str:
    """Toggle micro:bit edge connector pin P0, P1, or P2 (state: 0 or 1)."""
    send_line(f"PIN:{pin.upper()}:{1 if state else 0}")
    return f"Set {pin.upper()} to {1 if state else 0}"

ser = serial.Serial(PORT, BAUD, timeout=0.5)
time.sleep(2)  # wait for USB serial reset

client = genai.Client()  # automatically reads GEMINI_API_KEY from environment
stop_event = threading.Event()

def send_line(text: str) -> None:
    clean = " ".join(text.strip().splitlines())
    ser.write((clean + "\\n").encode("utf-8"))

def ask_jarvis(user_text: str) -> None:
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=user_text,
        config=types.GenerateContentConfig(
            system_instruction=(
                "You are Jarvis on a BBC micro:bit. "
                "Keep every spoken/LED reply under 8 words. "
                "${modeHint}"
            ),
            tools=[show_icon, set_pin] if ${protocolMode === 'command' ? 'True' : 'False'} else None,
        ),
    )
    reply = (response.text or "Done.").strip().replace("\\n", " ")
    print(f"Jarvis: {reply}")
    send_line(f"TEXT:{reply}" if ${protocolMode === 'command' ? 'True' : 'False'} else reply)

def read_serial_loop() -> None:
    while not stop_event.is_set():
        raw = ser.readline().decode("utf-8", errors="ignore").strip()
        if not raw:
            continue
        print(f"\\n[micro:bit] {raw}")
        if raw.startswith("TEMP:"):
            ask_jarvis(f"My micro:bit room temperature is {raw[5:]} C. Comment briefly.")
        elif raw.startswith("LIGHT:"):
            ask_jarvis(f"My micro:bit light sensor reads {raw[6:]}/255. Comment briefly.")
        elif raw == "SHAKE":
            ask_jarvis("The user just shook the micro:bit. React briefly.")

listener = threading.Thread(target=read_serial_loop, daemon=True)
listener.start()

print(f"Jarvis online on {PORT} @ {BAUD} baud. Type 'quit' to exit.")
try:
    while True:
        user_input = input("You: ").strip()
        if user_input.lower() == "quit":
            break
        if user_input:
            ask_jarvis(user_input)
finally:
    stop_event.set()
    ser.close()
    sys.exit(0)
`;
}

export function buildMicroPythonTemplate(baudRate: BaudRate): string {
  return `# main.py — Flash via the official micro:bit Python Editor
from microbit import *
import sys

uart.init(baudrate=${baudRate})

ICONS = {
    "HEART": Image.HEART,
    "HAPPY": Image.HAPPY,
    "SAD": Image.SAD,
    "CHECK": Image.YES,
    "ALERT": Image.SKULL,
    "SKULL": Image.SKULL,
    "NO": Image.NO,
    "SURPRISED": Image.SURPRISED,
    "CONFUSED": Image.CONFUSED,
    "DIAMOND": Image.DIAMOND,
    "HOUSE": Image.HOUSE,
}

PINS = {"P0": pin0, "P1": pin1, "P2": pin2}
display.show(Image.DIAMOND)
buffer = ""

while True:
    if button_a.was_pressed():
        print("TEMP:" + str(temperature()))
    if button_b.was_pressed():
        print("LIGHT:" + str(display.read_light_level()))
    if accelerometer.was_gesture("shake"):
        print("SHAKE")

    if uart.any():
        chunk = uart.read()
        if chunk:
            buffer += chunk.decode("utf-8", "ignore")
            while "\\n" in buffer:
                line, buffer = buffer.split("\\n", 1)
                line = line.strip()
                if line.startswith("ICON:"):
                    icon = ICONS.get(line[5:].upper())
                    if icon:
                        display.show(icon)
                elif line.startswith("PIN:"):
                    parts = line[4:].split(":")
                    pin = PINS.get(parts[0].upper())
                    if pin and len(parts) > 1:
                        pin.write_digital(1 if parts[1] == "1" else 0)
                elif line.startswith("TEXT:"):
                    display.scroll(line[5:], delay=80, wait=False)
                elif line:
                    display.scroll(line, delay=80, wait=False)
    sleep(25)
`;
}
