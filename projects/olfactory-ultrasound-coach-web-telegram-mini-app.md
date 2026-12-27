# Olfactory Web Audio

> Legacy project URL kept for compatibility. Use the canonical project link below.

> A Web Audio prototype with four presets, adjustable pulse timing and stereo pan.

## Summary
I built a browser interface for comparing audio settings. The diagram shows how gain rises and resets over six pulses, so you can inspect a setting before starting audio. I also fixed a race where a delayed browser response could start a tone after Stop. The prototype does not measure acoustic exposure or establish a sensory effect.

## Project Figures

![Web Audio presets, six adjustment sliders and a diagram of the gain over six pulses](https://zack-dev-cm.github.io/docs/images/olfactory-web-audio.jpg)

## Project Link
https://zack-dev-cm.github.io/projects/olfactory-web-audio.md

## Key Features
- Four presets with a gain diagram that follows the controls
- Stop cancels pending starts as well as active sessions
- An in-memory log keeps the latest eight feedback entries until reload
- An optional Telegram bot opens the web interface

## Tech Stack
- React
- TypeScript
- Vite
- Web Audio API
- Telegram Bot API

## Links
- [Source on GitHub](https://github.com/zack-dev-cm/olfactory-web)
