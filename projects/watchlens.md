# WatchLens

> WatchLens is a tool for studying viewer attention. Researchers can compare visual and audio cues with the moments people pause, replay a scene or swipe away.

## Summary
WatchLens puts the screen recording, playback audio and the viewer's notes on one timeline. A researcher can revisit a moment with the viewer and ask what they noticed in the picture, speech or music.

## What caught the viewer's attention?
Imagine a product demo where the price appears just as a voice mentions a discount. The viewer replays the clip. A researcher can ask which cue stood out and whether it affected their interest in buying. A replay alone cannot answer either question.

## WatchLens 0.7 on Android and Mac
I built this version for YouTube Shorts. The viewer starts a one- to three-minute session on Android and can include the front camera, microphone or phone motion. They review the recording on the phone and choose which tracks to share with a paired Mac.

## Finding a swipe
The Mac player flags vertical movement between frames. A camera pan can look like a swipe, so the reviewer can step through the surrounding frames and mark where the next clip actually starts.

## Project Figures

![WatchLens setup screen with a two-minute session selected and switches for the front camera and gaze check](https://zack-dev-cm.github.io/docs/images/watchlens-preview.png)

The Android setup screen lets the viewer choose a session length and recording inputs before capture starts.

## Project Link
https://zack-dev-cm.github.io/projects/watchlens.md

## Key Features
- Visual and audio cues on a shared timeline
- Viewer notes tied to playback
- Viewer control over recording and sharing

## Tech Stack
- Android
- Java
- OpenCV
- Python
- MediaPipe
- FFmpeg
- MediaProjection
