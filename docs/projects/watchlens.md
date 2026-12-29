# WatchLens

> WatchLens is a research tool for studying how visual and audio cues draw attention. It connects what people see and hear with changes in gaze and facial expression.

## Summary
Does a warning tone change how soon people look toward a flash of light? In one study design, participants look at a central cross. A dot flashes to the left or right. On half the trials, a tone sounds just before the flash. WatchLens places the cues and gaze estimates on one timeline so researchers can compare gaze shifts with and without the tone.

## Breathing and emotion recognition
In a second study design, participants hear a series of identical tones with an occasional change in pitch. WatchLens flags blinks and brow movements. Researchers can listen for possible breathing sounds on a separate microphone track. To study emotion recognition, they compare responses to familiar and unexpected tones with participants' own ratings of surprise.

## WatchLens 0.7 on Android and Mac
Participants choose which signals to record on their phone. For gaze tracking, they follow a series of dots on the screen to calibrate WatchLens. On the Mac, a researcher can jump to a visual change or a sound, inspect the estimated gaze area and compare facial movements with the participant's notes.

## What the participant shares
The participant reviews the session on the phone and chooses which tracks to share. They can export an encrypted file or send the selected tracks to a paired Mac.

## Project Figures

![WatchLens attention study showing a warning tone, a flash of light and a shift in gaze](https://zack-dev-cm.github.io/docs/images/watchlens-preview.png)

Researchers can compare the time from the flash to the first observed gaze shift on trials with and without a warning tone.

## Project Link
https://zack-dev-cm.github.io/projects/watchlens.md

## Key Features
- Visual and audio cues on a shared timeline
- Gaze estimates and changes in facial expression
- Review of possible breathing sounds alongside participant notes

## Tech Stack
- Android
- MediaPipe
- OpenCV
- Python
- Java
- NumPy
