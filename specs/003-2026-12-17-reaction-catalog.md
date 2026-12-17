# Specification: A catalog of reactions, so the body always answers

- **Specification ID**: 003
- **Date**: 2026-12-17
- **Slug**: reaction-catalog
- **Status**: Phase 1 implemented (idle, feeling, turn, time, presence); phases 2 and 3 proposed
- **Owner**: Renderer / body (`being.ts`, `idle/`, `touch.ts`)
- **Related Specification**: [001 — Reacting to the owner's laughter](001-2026-12-13-laughter-reaction.md)
- **Related Mock Contract**: none

---

## Context & Background

The body moves in three ways today:

- **Reflexes** in `being.ts`, every frame: breathing, blinking, gaze, listening, swaying with its own voice.
- **Idle actions** in `idle/actions/`: six small things it does in the silence (`settle`, `look-around`, `stretch`, `sigh`, `wiggle`, `firefly`), each an `IdleAction` picked by weight from the mood.
- **Claude's score**: postures, gazes and animations written per reply, with 18 named motions in the prompt.

Touch has two reactions (a tap startles, a slow rub earns a smile) and four games in `company/play.ts`. Time of day only chooses which game it offers. Nothing reacts to the tablet being moved.

---

## Problem Statement

### 1. Most things that happen get no answer

A poke, a flick, a long press, the owner walking away, a long wait for a reply, a failed search, the hour turning, the tablet being tilted: the body does the same thing it was already doing. A creature feels alive when every event gets some answer, even a small one.

### 2. Reactions are scattered, each wired by hand

Idle actions have a clean contract, but touch reactions, the reunion and the games each have their own state and their own wiring in `being.ts`. Adding a reaction means editing the body.

### 3. The feeling does not choose the reaction

Only idle actions weigh the mood. A tap gets the same bounce whether it is happy or low.

---

## Solution

One catalog of about forty reactions. Each one belongs to a **category** (what set it off) and has a **feeling** (the moods in which it is likely). A trigger never names a movement: it names what happened, and the catalog picks, by mood, which reaction answers.

1. Generalize `IdleAction` into `Reaction`: the same `name`, `doing`, `duration`, `weight(mood, …)` and `play(moment, body)`, plus the `trigger` it answers.
2. One entry point, `being.react(trigger, detail?)`, called by the adapters (touch, camera, clock, sensors, voice turn). Idle keeps its own timer and calls the same picker with the `idle` trigger.
3. The picker: among the reactions for that trigger, weigh by mood, never repeat the last one, weaken on repetition (habituation), and respect a priority between categories so a touch cuts an idle action but never a reply's score.
4. Every trigger has at least one reaction with a weight that is never zero, so something always answers.
5. What it did goes to Claude with the next turn (`doing`), as idle actions already do.

### Categories and priority

Highest first: `touch`, `motion` (the device), `turn` (the conversation), `feeling` (a mood change), `presence`, `time`, `idle`. A reaction never plays over Claude's score while it speaks, except `touch` and `motion`.

### The catalog

Feeling uses the four moods: happy, excited, close, confident (↑ high, ↓ low).

**Idle — on its own, in the silence (10 new, 6 existing stay)**

| Name | What it does | Feeling |
| --- | --- | --- |
| `hum` | sways side to side in a slow rhythm, eyes half closed | happy ↑ |
| `daydream` | eyes drift up, a few particles orbit slowly overhead | close ↑, excited ↓ |
| `shake_off` | shakes like a wet animal, throwing sparks | excited ↑ |
| `peek` | slides to an edge, then peeks back at the owner | excited ↑, confident ↑ |
| `preen` | pulses run strand by strand, tidying the web | confident ↑ |
| `droop` | sinks, dims, looks down | happy ↓ |
| `pace` | drifts left and right, restless | excited ↑, happy ↓ |
| `puff` | swells and glows, standing tall | confident ↑ |
| `curl` | shrinks into a small tight ball | confident ↓, close ↓ |
| `chase` | spins after its own ring | happy ↑, excited ↑ |

**Touch — a finger on the body (8)**

| Name | Trigger | What it does | Feeling |
| --- | --- | --- | --- |
| `poke` | a short press | dents where pressed, recoils, looks at the finger | any |
| `tickle` | fast small rubs | giggles: quick shake, sparks, eyes shut tight | happy ↑ |
| `double_hop` | two quick taps | hops and blinks twice | excited ↑ |
| `melt` | a long still press | softens toward the finger, eyes close | close ↑ |
| `spin_top` | a fast swipe across | spins like a top, eyes dizzy afterwards | excited ↑ |
| `taffy` | a drag from the body | stretches after the finger, snaps back | happy ↑ |
| `eye_guard` | a press on an eye | that eye squints shut, it pulls away | confident ↓ |
| `enough` | rubbed for too long | leans away, a small huff | close ↓ |

**Motion — the device itself (4)**

| Name | Trigger | What it does | Feeling |
| --- | --- | --- | --- |
| `slosh` | tilted | particles slide to the low side, it braces against it | any |
| `tumble` | shaken | falls apart, reassembles, eyes dizzy | any |
| `startle` | a sudden move | eyes wide, a jump, looks around | confident ↓ stronger |
| `hide` | covered or in the dark | shrinks and dims, peeks out | confident ↓ |

**Turn — the conversation (6)**

| Name | Trigger | What it does | Feeling |
| --- | --- | --- | --- |
| `perk` | the wake word, or the owner starts after a long quiet | pops up, eyes wide | close ↑ |
| `impatient` | a reply taking long | looks up and aside, pulses tick faster | confident ↑ |
| `radar` | searching the web | the ring leaves the body and sweeps around it | any |
| `puzzled` | nothing understood | tilts, one eye bigger than the other | any |
| `slump` | no connection, a failure | sags, a slow shake side to side | happy ↓ |
| `swallow` | interrupted while speaking | stops short, blinks, small recoil | confident ↓ |

**Feeling — the mood just moved (8)**

The reply's mood change is written first in the JSON and arrives before the speech, so this reaction plays at once and costs nothing more.

| Name | Trigger | What it does |
| --- | --- | --- |
| `burst` | happy rises | a quick swell and a ring of sparks |
| `deflate` | happy falls | loses height, dims |
| `buzz` | excited rises | fast shiver, pulses everywhere |
| `exhale` | excited falls | one long slow breath out, settles lower |
| `nestle` | close rises | leans toward the owner, eyes smile |
| `withdraw` | close falls | pulls back a little, looks away |
| `tall` | confident rises | stretches up, steady gaze |
| `small` | confident falls | shrinks, eyes dart |

**Presence — the owner in view (3 new, the reunion stays)**

| Name | Trigger | What it does | Feeling |
| --- | --- | --- | --- |
| `lean_back` | the face comes very close | leans back, big eyes, then smiles | close ↓ stronger |
| `watch_go` | the face leaves the view | follows to the edge, stays looking a moment | close ↑ |
| `shy` | stared at for long | glances away and back | confident ↓ |

**Time — the clock (5)**

| Name | Trigger | What it does | Feeling |
| --- | --- | --- | --- |
| `sunrise` | first activation of the morning | a long stretch, light rising | any |
| `chime` | the hour turns | one small hop and a pulse | happy ↑ |
| `dusk` | evening begins | light lowers a step, movements slow | any |
| `yawn` | late at night | fights off sleep (exists as an invitation today) | excited ↓ |
| `sulk` | hours with nobody | turned a little away when the owner returns | close ↓ |

Total: 44 new reactions, 50 with the idle actions that exist.

---

## Practical Gains & Operational Outcomes

1. **Something always answers**:
   - *Before*: two touch reactions; most events change nothing.
   - *Now*: every trigger has a reaction, chosen by mood.

2. **One place to add a reaction**:
   - *Before*: each kind of reaction has its own state inside `being.ts`.
   - *Now*: a file in `reactions/<category>/`, listed in its index. Nothing else changes.

3. **Same behavior on desktop and tablet**:
   - *Before*: touch is converted from the mouse; device motion has no method.
   - *Now*: every trigger is an explicit call (`react('shaken')`), fed by whichever adapter the platform has.

---

## User Stories

- [ ] 1. As the owner, I want it to react differently when I poke, tickle, hold or flick it, so that touching it feels like touching a creature.
- [ ] 2. As the owner, I want its reaction to depend on its mood, so that it is not a button that always does the same.
- [ ] 3. As the owner, I want to see how a reply made it feel before it speaks, so that it seems to feel first and talk after.
- [ ] 4. As the owner, I want it to notice when I tilt or shake the tablet, so that the body seems to be inside the device.

---

## Architecture Gate

### 1. Bounded Context & Ubiquitous Language
- **Context**: the body's local behavior, in the renderer. No model call.
- **Package Ownership**: `src/renderer/reactions/` (contract, picker, one folder per category); `being.ts` exposes `react()` and applies the result like `idleShift`; adapters stay in `input.ts`, `camera.ts`, `voice-control.ts` and a new `motion.ts`.
- **Ubiquitous Terms**:
  - `Trigger`: what happened, as a name.
  - `Reaction`: one movement that may answer a trigger.
  - `Feeling`: the mood weights that make a reaction likely.

### 2. Aggregate Root & State Transitions
- **Entities & State Machine**: at most one reaction plays; a higher category replaces it; when it ends the posture eases back.
- **Invariants**: reduced motion plays none; nothing plays over held forms or while an addon holds the screen; no reaction repeats twice in a row.

### 3. Commands, Queries & Domain Ports
```ts
interface Reaction {
  readonly name: string;
  readonly trigger: Trigger;
  /** In English, for Claude: what it was doing. */
  readonly doing: string;
  readonly duration: readonly [number, number];
  weight(mood: Mood, detail: TriggerDetail): number;
  play(moment: IdleMoment, body: ReactionBody): void;
}

interface Reacts {
  /** Something happened. `detail`: where on the body, how strong, which side. */
  react(trigger: Trigger, detail?: TriggerDetail): void;
}
```
`ReactionBody` is today's `IdleBody` (`add`, `look`, `spark`) plus `dent(x, y, amount)`, `scatter(amount)` and `lean(x, y)` for the reactions that move the matter itself.

---

## Implementation Decisions

1. Three phases, each usable alone:
   - **Phase 1** (posture only, no new input): contract, picker, and the `idle`, `feeling`, `turn`, `time` and `presence` reactions, 32 in all.
   - **Phase 2**: a gesture recognizer in `touch.ts` (short press, double tap, long press, swipe, drag, fast rub) and the 8 `touch` reactions, with `dent`.
   - **Phase 3**: `motion.ts`, an adapter from the device's accelerometer to `react('tilted' | 'shaken' | 'moved')`, and the 4 `motion` reactions.
2. Existing idle actions move into the catalog unchanged; `IdleLife` keeps the timing and drowsiness.
3. The `feeling` trigger fires from the early part of the streamed reply, in `voice-control.ts`, when a mood dimension changes by more than a threshold.
4. Claude is not told the catalog: these are reflexes. It keeps writing its own score, and learns what the body did through `doing`.

---

## Testing Decisions

### Unit & Profile Tests
- The picker: every trigger returns a reaction for any mood; no immediate repeat; priority between categories.
- Each reaction keeps every posture value inside `postureRanges` over its whole duration.
- The gesture recognizer, from recorded pointer sequences.

### Regression Tests
- Idle actions are picked as often as before for the same mood.
- The games in `company/play.ts` still win over touch reactions when a game is on.

---

## Acceptance Criteria

- [ ] 1. Every trigger listed above produces a visible reaction on desktop and on the tablet.
- [ ] 2. The same trigger gives different reactions in opposite moods.
- [ ] 3. A reaction is added with one file and one line in an index.
- [ ] 4. No reaction makes a call to Claude.
- [ ] 5. `npx tsc --noEmit -p .` passes.

---

## Out of Scope

- Reacting to sound outside a turn (it changes when the microphone is open).
- New forms or pictures; this is about the body.
- Teaching Claude the catalog by name.

---

## Further Notes

The numbers (durations, thresholds, how fast a reaction weakens on repetition) are starting points to tune on the tablet.
