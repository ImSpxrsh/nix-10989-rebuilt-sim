# BLAST Phoenix (team 10989) robot code facts: branch `viratScaffold`, commit dd6a5ae "comp changes" (2026-10-27)

Source: `mods/phoenix-src/repo` (a clone; the default branch `main` is only a 1,440-line drivetrain scaffold). Everything below is read from the source, file named in brackets.

## Driving
- Field-centric, open-loop; `MaxSpeed = TunerConstants.kSpeedAt12Volts` (5.99 m/s measured), stick slew limiters 3.0/s on x, y and rotation. [RobotContainer.java]
- **Shoot slowdown:** while either RT (shoot trigger) is held, drive translation AND rotation are scaled by `kShootDriveScale = 0.3` ("keeps the swerve from starving the drum of voltage mid-shot"). While aimed (the RT hold) the sticks are NOT slew limited, so shoot-on-the-move answers instantly. [RobotContainer.java, lines 84-86, 442-446, 187-193]
  - NOTE: the user remembered "50%"; the code says 0.3 (30%). One constant to flip.
- Right bumper = 0.3x slow mode (same scale). Aim: back of the robot faces the hub, heading kP 8.0, tolerance 1.0 deg, rate cap 100% of MaxAngularRate; right stick nudges the heading at 0.2x, clamped to +-20 deg. [RobotContainer.java]
- Swerve: kDriveGearRatio 5.1545, kSteerGearRatio 12.1, wheel radius 2 in, drive supply 70 A, steer stator 60 A. [TunerConstants.java]

## Intake [Intake.java, Constants.java]
- Pivot (Kraken, CANcoder on the output 1:1): stowed -0.48 rot, deployed +0.45 rot (measured stops, span 0.925 rot). Motion Magic: cruise 1.5 rot/s, accel 12 rot/s^2, jerk 60 rot/s^3 ("snappy profile"). So a deploy or stow takes about 0.75 s.
- Roller: closed-loop `kRollerBaseRPS = 38` RPS, roller diameter 1.125 in, supply 40 A, stator 30 A. Outtake: duty -0.5 (hold X, only while deployed).
- B toggles: stowed -> deploy + roller on; deployed and running -> stow; deployed and outtaking -> resume intake. Rollers run whenever deployed and not outtaking.
- **shootDip()** (runs on every RT press): rollers muted, pivot ramps LINEARLY from deployed toward stowed over 4.0 s, at 4.0 s it commands deployed again, command ends at 4.3 s; rollers resume via the deploy latch. [Intake.java 149-168; RobotContainer.java 506-509]
- Boot homing: drives to the nearer end at 15% duty until stall (25 A for 0.15 s), 3 s timeout; persistent home trim.

## Hopper / agitator [Constants.java; Hopper.java not yet read in full]
- Agitator idle -10 RPS (match idle trickle), max 40 RPS; supply 30 A, stator 40 A. Spindle idle +10 RPS.
- Shooting: spindle command `kShootSpindleRps = -30`, and `hopper.feedWhenReady(shooter, idle, max)` kicks to full feed once the drum is at speed.

## Shooter [Constants.java]
- Drum 3 in diameter, 1:1 gearing, max 6000 RPM, 2 Krakens (supply 80 A, stator 100 A). Spin-up via Motion Magic 150 rps/s. Overramp +300 RPM decaying over 0.5 s. At-speed band: +300 / -100 RPM. Spindle 24:15, 1.125 in.
- Distance -> drum RPM table: 0.5 m 3100, 1.0 m 3350, 1.5 m 3500, 2.0 m 3750, 2.5 m 4000, 3.0 m 4200, 3.5 m 4500, 4.0 m 4750.
- Exit speed model: slip 0.85, rollers 1.125 in at 40:24.

## Hood [Constants.java]
- Boot-relative frame, stow = 0, **deploy span = 27.5 degrees** (measured; user had said "I think 22.5"). Motion Magic: cruise 3 rps, accel 18, jerk 75 (mechanism rot/s through a 29.6:1 winch, i.e. 770 sensor-deg per 26 deg).
- Distance -> hood degrees: 0.5 m 3.0, 1.0 m 3.4, 1.5 m 4.6, 2.0 m 5.8, 2.5 m 7.0, 3.0 m 7.8, 3.5 m 7.8, 4.0 m 8.0 (so the hood only uses the bottom third of its travel).

## Muzzle model [Constants.java Aim]
- Muzzle 28 in off the carpet, 10 in behind robot centre; target height 72 in; hub aim point 12 in toward field centre.
