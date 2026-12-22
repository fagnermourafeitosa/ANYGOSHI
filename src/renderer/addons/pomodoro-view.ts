// The pomodoro on screen, made of the same stuff as the body. The body shrinks
// to the middle; around it, a ring of points is the time: lit points are the
// time left, and they go out one by one, clockwise from the top. Under the body,
// the time in numbers and the cycle: one point per focus until the long break,
// filled when done. A bright point marks the exact edge of the time, creeping
// between the ring's points, and a faint spark runs once around every minute,
// so the passing of time is always seen. Resting, everything glows softer and the ring fills again.
import type { PomodoroState } from '../../addons/pomodoro';
import { fieldColor, type Rgb, shade } from '../particles/color';
import { type AddonViewPart, clock } from './view';

const ringPoints = 72;
const cycle = 4;

export const pomodoroView: AddonViewPart = {
  name: 'pomodoro',
  compact: () => true,
  paint(context, state, now, size) {
    const pomodoro = state as PomodoroState;
    const focus = pomodoro.phase === 'focus';
    const left = Math.max(0, Math.min(1, (pomodoro.endsAt - now) / pomodoro.totalMs));
    // Focusing, the ring empties; resting, it fills back up.
    const lit = focus ? left : 1 - left;
    const seconds = now / 1000;
    const here: Rgb = [0, 0, 0];
    const colorAt = (x: number, y: number, step: number) => shade(fieldColor(x, y, size, performance.now() / 1000, false, here), step);
    const center = size / 2;
    const radius = size * 0.36;
    const strength = focus ? 1 : 0.55;

    const at = (along: number): [number, number] => {
      const angle = -Math.PI / 2 + along * Math.PI * 2;
      return [center + Math.cos(angle) * radius, center + Math.sin(angle) * radius];
    };

    context.save();
    for (let i = 0; i < ringPoints; i++) {
      const along = i / ringPoints;
      const angle = -Math.PI / 2 + along * Math.PI * 2;
      const on = along < lit;
      // The point at the edge of the time breathes, so the ring looks alive.
      const edge = on && (i + 1) / ringPoints >= lit;
      const twinkle = Math.sin(seconds * 1.6 + i * 0.9);
      context.globalAlpha = on ? strength * (edge ? 0.55 + 0.45 * Math.sin(seconds * 3) : 0.75 + 0.2 * twinkle) : 0.1;
      context.fillStyle = colorAt(...at(along), on ? Math.round(2 + twinkle) : 1);
      context.beginPath();
      context.arc(center + Math.cos(angle) * radius, center + Math.sin(angle) * radius, on ? 1.5 : 1.1, 0, Math.PI * 2);
      context.fill();
    }

    // The edge of the time, exactly where it is now: a brighter point that
    // creeps along with the time left, between the ring's points.
    const [headX, headY] = at(lit);
    context.globalAlpha = strength;
    context.fillStyle = colorAt(headX, headY, 4);
    context.beginPath();
    context.arc(headX, headY, 2.6 + 0.4 * Math.sin(seconds * 3), 0, Math.PI * 2);
    context.fill();

    // The seconds: a faint spark that runs around the ring once a minute, so
    // time is seen passing even when the ring has barely moved.
    const second = ((pomodoro.totalMs - (pomodoro.endsAt - now)) / 60_000) % 1;
    for (let trail = 0; trail < 6; trail++) {
      const [x, y] = at((second - trail * 0.004 + 1) % 1);
      context.globalAlpha = 0.5 * strength * (1 - trail / 6);
      context.fillStyle = colorAt(x, y, 3);
      context.beginPath();
      context.arc(x, y, 1.6 - trail * 0.15, 0, Math.PI * 2);
      context.fill();
    }

    // The time, under the body.
    context.globalAlpha = 0.9 * strength;
    context.fillStyle = colorAt(center, center, 4);
    context.font = `600 ${Math.round(size * 0.085)}px Nunito, system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(clock(pomodoro.endsAt - now), center, center + size * 0.15);

    // The cycle: done points filled, the rest hollow.
    const inCycle = cycle - pomodoro.untilLong;
    const gap = 9;
    for (let i = 0; i < cycle; i++) {
      const x = center + (i - (cycle - 1) / 2) * gap;
      const y = center + size * 0.235;
      context.beginPath();
      context.arc(x, y, 2, 0, Math.PI * 2);
      if (i < inCycle) {
        context.globalAlpha = 0.9 * strength;
        context.fillStyle = colorAt(x, y, 2);
        context.fill();
      } else {
        context.globalAlpha = 0.45 * strength;
        context.strokeStyle = colorAt(x, y, 1);
        context.lineWidth = 0.8;
        context.stroke();
      }
    }
    context.restore();
  },
};
