# Liva Streaming Engine — Local IPC Protocol (v1)

Transport:
- **Windows:** Named Pipe `\\.\pipe\liva-studio-engine-v1`
- **macOS/Linux (dev):** Unix Domain Socket `/tmp/liva-studio-engine-v1.sock`
- **Framing:** Newline-delimited JSON-RPC 2.0 (`NDJSON`)

## Core Commands (Electron Main -> Engine)
- `engine.ping` -> `{ ok: true, version, encoders: ["NVENC", "X264"] }`
- `devices.list` -> Enumerates native DirectShow / MediaFoundation / V4L2 video & audio devices
- `scene.apply` -> Applies scene graph, source transforms, and transition type without dropping RTMP
- `effects.update` -> Updates chroma key parameters, beauty sliders, color grading, or LUT path
- `output.start` / `output.stop` -> Controls a single RTMP destination independently
- `output.setStandby` -> Switches one or all outputs to continuous standby media frames
- `recording.start` / `recording.stop` -> Controls local MKV/MP4 recording branch

## Telemetry Events (Engine -> Electron Main)
- `telemetry.tick` (1 Hz): `{ fps, cpuPercent, gpuPercent, droppedFrames, outputs: [...] }`
- `output.stateChanged`: `{ destinationId, status, reason }`
- `audio.levels` (20 Hz): `{ channels: [{ id, peakDb, rmsDb }] }`
