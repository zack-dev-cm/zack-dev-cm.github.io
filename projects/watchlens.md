# WatchLens

> WatchLens helps researchers study attention and microexpressions. It aligns visual and audio cues with gaze shifts and subtle movements of the brows, eyelids and mouth.

## Summary
Is a brief brow lift more common after an unexpected change in pitch? In one study design, participants hear a sequence of tones. Most have the same pitch, but occasionally one is higher. WatchLens places the sounds and facial movements on one timeline so researchers can compare the same interval after each tone.

## Reviewing possible microexpressions
A researcher can follow a brief brow lift from the first visible change until the brows settle. Nearby frames help them check for a blink or a head turn. They can also listen for possible breathing sounds on a separate microphone track. In emotion recognition studies, researchers compare these observations with participants' own ratings of surprise.

## How sound guides visual attention
Does a warning tone change how soon someone looks toward a flash of light? Participants look at a central cross while a dot flashes to the left or right. On half the trials, a tone sounds just before the flash. Researchers can compare the timing of gaze shifts with and without the tone.

## WatchLens 0.7 on Android and Mac
Participants choose what to record on their phone and follow a series of dots to calibrate gaze tracking. On the Mac, WatchLens flags moments when the brows move, the eyelids widen or narrow, or the corners of the mouth lift. Researchers can inspect nearby frames, though very fast movements can fall between them.

## What the participant shares
The participant reviews the session on the phone and chooses which tracks to share. They can export an encrypted file or send the selected tracks to a paired Mac.

## Project Figures

![WatchLens study example showing a brow at rest, a brief lift after a tone and a return to rest](https://zack-dev-cm.github.io/docs/images/watchlens-preview.png)

A brief brow lift after a change in pitch is a candidate for review. Researchers can check whether the same movement follows familiar tones.

## Project Link
https://zack-dev-cm.github.io/projects/watchlens.md

## Key Features
- Visual and audio cues alongside gaze estimates
- Review of possible microexpressions before and after a cue
- Possible breathing sounds and participant notes

## Tech Stack
- Android
- MediaPipe
- OpenCV
- Python
- Java
- NumPy
