# IdleLens

> IdleLens combines engine and exhaust sound analysis with OBD-II diagnostics to investigate intermittent car problems.

## Summary
Sometimes you can hear the exhaust skip a beat while the rev counter barely moves. Did the engine actually slow down? I built IdleLens to compare what a driver hears and feels with what the car reports.

## Listening to the engine and exhaust
I listen to separate recordings from the engine bay and the tailpipe. The audio tools track the rhythm of repeated pulses and flag brief bursts of sound. A change in rhythm gives me a reason to check engine speed, fuel corrections and cylinder readings in the diagnostic report.

## IdleLens 1.17 on Android and Mac
I built this version to investigate a rough idle. During a parked scan, the Android app reads data through an OBD-II adapter. The driver taps a button when the engine stumbles. The phone saves that time with the readings for offline review. On the Mac, I can estimate engine speed from the recording and compare it with the RPM reported by the car.

## Adapting IdleLens to another car
Each engine has its own firing rhythm and cylinder layout. For another car, I would adjust the audio analysis and engine map, then check which readings its controllers support. The driver can keep the same process for marking symptoms and reviewing reports.

## Project Figures

![IdleLens shows cylinder three highlighted on an example engine map](https://zack-dev-cm.github.io/docs/images/idlelens-preview.png)

The Android app shows the selected cylinder on an example engine map.

## Project Link
https://zack-dev-cm.github.io/projects/idlelens.md

## Key Features
- Engine and exhaust recordings alongside OBD-II reports
- Engine speed estimates from sound
- Timestamped symptom markers and offline report history

## Tech Stack
- Android
- OBD-II
- Python
- SciPy
- Java
- Bluetooth LE
- CAN bus
