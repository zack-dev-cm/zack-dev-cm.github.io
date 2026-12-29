# IdleLens

> IdleLens connects an Android phone to a BMW X6 over Bluetooth and saves diagnostic readings for review after a parked test.

## Summary
I built IdleLens to investigate an intermittent rough idle. A driver can mark the instant the engine stumbles. The app saves that time with cylinder readings, fuel corrections and charging voltage so the driver can compare them later, away from the car.

## From a symptom to a cylinder
The phone shows the eight cylinders as seen from the front of the engine. It compares counters before and after an idle sample and keeps the driver's observation separate. A change in a counter can narrow the next check without proving which part failed.

## Keeping a useful report when the link drops
The phone saves each report before sending it to a paired Mac. If a receipt goes missing, the app can retry delivery without repeating a vehicle request. The Mac checks for duplicate reports. A timed lighting test requires separate approval on the phone.

## Checking the diagnostic software
For version 1.17, I tested the parser with 5,000 malformed or random frames and ran six Android framework tests. Simulated scans covered missing replies, interrupted reads and mismatched vehicle identities. The source and vehicle records stay private.

## Project Figures

![IdleLens shows two banks of four cylinders with cylinder three highlighted on the engine map](https://zack-dev-cm.github.io/docs/images/idlelens-preview.png)

The cylinder map uses the driver's view from the front of the parked car. The highlight shows a position on the map.

## Project Link
https://zack-dev-cm.github.io/projects/idlelens.md

## Key Features
- Bluetooth scans with offline report history
- Eight-cylinder map and timestamped symptom markers
- Separate engine and gearbox replies

## Tech Stack
- Android
- Java
- Bluetooth LE
- OBD-II
- CAN bus
- Python
