# IdleLens

> IdleLens is a vehicle diagnostics app. It helps drivers investigate intermittent problems by matching symptoms to readings from the car.

## Summary
A symptom may disappear before anyone can inspect the car. During a parked check, the driver can mark the moment it happens. IdleLens saves the observation alongside the readings so the driver can review them later, even offline.

## Adapting IdleLens to another car
The way drivers mark symptoms, save reports and review past sessions can stay the same. For each car, I would check which readings its controllers support and adapt the diagnostic requests and engine map.

## IdleLens 1.17 on Android
I built this version to investigate an intermittent rough idle. The phone reads engine data through an OBD-II adapter. When the driver marks a stumble, they can compare cylinder readings, fuel corrections and charging voltage around that time.

## Reviewing a saved report
The engine map shows where each cylinder sits. The driver can review readings on the phone or send the report to a paired Mac. If the connection drops, the phone can resend the report without running the scan again.

## Project Figures

![IdleLens shows cylinder three highlighted on an example engine map](https://zack-dev-cm.github.io/docs/images/idlelens-preview.png)

The example map shows the engine from the front. The highlight marks the selected cylinder.

## Project Link
https://zack-dev-cm.github.io/projects/idlelens.md

## Key Features
- Timestamped symptom markers
- Offline report history
- Cylinder map and readings from the engine and gearbox

## Tech Stack
- Android
- Java
- Bluetooth LE
- OBD-II
- CAN bus
- Python
