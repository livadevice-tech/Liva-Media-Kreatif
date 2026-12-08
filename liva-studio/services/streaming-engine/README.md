# Liva Streaming Engine (`services/streaming-engine`)

> **Status:** IPC Contract Defined (Phase 7 C++ / GStreamer Implementation)

## Planned Native Stack
- **Language:** C++20 (CMake build)
- **Multimedia Pipeline:** GStreamer 1.24+ (primary capture, compositing, tees, independent output queues)
- **Encoding & Muxing:** FFmpeg / GStreamer hardware encoders (`nvh264enc`, `amfh264enc`, `qsvh264enc`, `x264enc` fallback) + AAC audio
- **Computer Vision:** OpenCV + MediaPipe for real-time chroma key, skin smoothing, and color grading LUTs

## Design Guarantees
- Runs as a supervised child process of Electron Main Process.
- Scene switching (`scene.switch`) swaps compositor inputs seamlessly without tearing down active RTMP sinks.
- Standby mode (`output.setStandby`) switches video/audio tee branches to a continuous standby media source while preserving monotonic PTS/DTS timestamps.
- Independent output queues ensure a Shopee RTMP disconnect never interrupts TikTok RTMP output.
