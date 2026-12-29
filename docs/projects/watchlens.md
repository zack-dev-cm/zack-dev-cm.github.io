# WatchLens

> WatchLens records short YouTube sessions on Android so viewers can replay what they saw and heard just before a swipe.

## Summary
A long pause on a video could mean a replay, an interruption or a moment of interest. I built WatchLens to put the screen recording, playback audio and the viewer's own notes on one timeline. The viewer can jump back to a moment and explain what happened.

## The viewer chooses what to share
Recording starts on the phone and lasts up to three minutes. The viewer can add the front camera, microphone or motion sensors, review the session locally and choose which tracks to export. The Mac can receive an encrypted file or resume a transfer over a paired connection.

## Finding a swipe
The Mac review tool looks for vertical movement between screen frames. A camera pan inside a video can look like a swipe, so the player flags the moment for review. The viewer can check the surrounding frames and mark where the next Short actually started.

## What the tests cover
For version 0.7, 144 local tests and 21 Android framework tests passed. They cover timing, transfer recovery and review controls. The source and recordings stay private.

## Project Figures

![WatchLens setup screen with a two-minute session selected and switches for the front camera and gaze check](https://zack-dev-cm.github.io/docs/images/watchlens-preview.png)

The Android setup screen lets the viewer choose a session length and recording inputs before capture starts.

## Project Link
https://zack-dev-cm.github.io/projects/watchlens.md

## Key Features
- One clock for screen, audio, camera and motion
- Notes tied to playback time
- Track selection before encrypted export

## Tech Stack
- Android
- Java
- OpenCV
- Python
- MediaPipe
- FFmpeg
- MediaProjection
