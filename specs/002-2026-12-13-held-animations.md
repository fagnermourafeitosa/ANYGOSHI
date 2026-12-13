# Specification: Held animations, so a requested shape stays

- **Specification ID**: 002
- **Date**: 2026-12-13
- **Slug**: held-animations
- **Status**: Proposed
- **Owner**: Renderer / body (being, animation host) and the prompt
- **Related Specification**: none
- **Related Mock Contract**: none

---

## Context & Background

The owner can ask for a shape or a place. Today the body does it while the animation plays and then goes back to something else. The posture (size, stretch, x, y, eyes and so on) is held until a later moment or the `after` posture changes it. Animations are different: each one ends and the body springs back (src/prompt.md says so, and the animation host stops them at the end of their duration). The deformation of the nodes lives only in animations, so it cannot persist.

---

## Problem Statement

### 1. A requested deformation cannot persist
A deformation of the nodes is written as a `point` animation. Its envelope `c.env` falls back to 0 at the end, so the body returns to the sphere. The owner asked for a state and got a gesture.

### 2. The `after` posture can overwrite a requested place (already addressed)
Position is now part of the posture (`x`, `y`), held like size, and the prompt tells the model to repeat a requested posture in `after`. Kept here for context; no further work in this spec.

### 3. Small drifts on top
src/renderer/being.ts adds activity shifts (listening, thinking, speaking) and mood tints to the held posture, so even a correct held pose looks slightly different from what was asked. This is intended, but it adds to the feeling that the request was not respected.

---

## Solution

1. Add a `hold` field to an animation (boolean). When true, the envelope rises as usual and then stays at 1 after `duration`, instead of falling back to 0.
2. While held, the progress `c.k` stops at 1 and `c.t` keeps running: code written for a gesture stays at its end pose instead of undoing itself, and motion that uses time keeps the shape alive.
3. Releasing is explicit, because the app cannot tell on its own that the owner asked for something else: each moment gets a `release` list of animation names to let go ("*" lets go of all). Released, the envelope falls back to 0 in half a second and the animation ends.
4. A held animation also ends when a new held one with the same name replaces it, when a third one is held (the oldest goes, so at most 2), when the body becomes an emoji or image, or on reset.
5. Held animations do not count as gestures for the reflexes: the eyes still dart and look back at the owner after a gesture, as with nothing held.
6. The reply schema (src/reply.ts) gets `hold` on animations and `release` on moments. The prompt (src/prompt.md) explains: use `hold` when the owner asks for a state, never for plain gestures; release when they ask to go back.
7. Safety: a held animation that throws or runs too slowly is dropped like any other.

---

## Practical Gains & Operational Outcomes

1. **Respecting requests**:
   - *Before*: a requested shape lasts only for the duration of the animation.
   - *Now*: it stays until the owner asks otherwise.

2. **Predictability**:
   - *Before*: the final posture depends on the model remembering to copy x and y into `after`.
   - *Now*: the prompt rule plus held animations make the end state follow the request.

3. **Character**:
   - *Before*: the owner's commands feel like tricks that vanish.
   - *Now*: the creature obeys a request to change, the way it already obeys a color request.

---

## User Stories

- [ ] 1. As the owner, I want to ask Anygoshi for a shape and have it stay that way, so that my request is respected.
- [ ] 2. As the owner, I want to ask it to go back and see it return to the sphere, so that I stay in control.
- [ ] 3. As the developer, I want held animations limited and cleared on reset, so that the body can never get stuck.

---

## Architecture Gate

### 1. Bounded Context & Ubiquitous Language
- **Context**: renderer body animation.
- **Package Ownership**: src/animations.ts and src/renderer/animation-host.ts (lifetime and envelope), src/reply.ts (schema), src/renderer/animation-worker.ts (envelope input), src/prompt.md (guidance).
- **Ubiquitous Terms**:
  - `hold`: an animation whose envelope stays at 1 after its duration, with its progress frozen at 1.
  - `release`: a moment's list of held animations to let go; the envelope eases back to 0 and the animation ends.

### 2. Aggregate Root & State Transitions
- **Entities & State Machine**: animation: playing, then held, then releasing, then done. A non-held animation goes playing, then done, as today.
- **Invariants**: at most 2 held animations; a held name is unique; becoming an emoji or image and reset clear all; held animations are not gestures for the reflexes.

### 3. Commands, Queries & Domain Ports
```ts
interface Animation { /* existing fields */ hold: boolean }
interface Moment { /* existing fields */ release: string[] } // "*" = all
interface AnimationHost { release(names: string[]): void; readonly gesturing: boolean }
```

---

## Implementation Decisions

1. The worker owns held state: the envelope comes from time, the `hold` flag and the release time; releasing uses a half-second fall.
2. The voice control applies a moment's `release` before starting its animations, so "go back" and a new shape can happen in the same moment.
3. The worker reports how many non-held animations run, and the body's reflexes read that instead of "anything running".
4. Keep each file under 500 lines; the worker stays the only owner of animation lifetime.
5. Nothing in the animation code gets new powers: still pure math in the isolated worker.

---

## Testing Decisions

The project has no test suite yet, so this is verified by the build and by hand:
- Type check and build pass.
- Through the API: asking to keep a shape returns an animation with `hold`; asking to go back returns a `release`; a plain gesture comes without `hold`.
- In the app: the shape stays after the speech; asking to go back returns the sphere; a reply without `hold` behaves as before.

---

## Acceptance Criteria

- [ ] 1. A requested shape stays until the owner asks for something else.
- [ ] 2. Asking to go back returns the sphere.
- [ ] 3. Becoming an emoji or image pauses and then clears held animations.
- [ ] 4. Gestures without `hold` behave exactly as before.
- [ ] 5. The project's type check and build pass with 0 errors.

---

## Out of Scope

- Remembering held shapes across app restarts.
- Changing the mood tints or the listening and speaking shifts.
- Letting the model change the body outside the animation sandbox.

---

## Further Notes

Position (`x`, `y`) became part of the posture separately, so a requested place already holds; this spec covers deformations only.
