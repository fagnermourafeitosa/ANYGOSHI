# Specification: Reacting to the owner's laughter

- **Specification ID**: 001
- **Date**: 2026-12-13
- **Slug**: laughter-reaction
- **Status**: Proposed
- **Owner**: Renderer / listening reflexes
- **Related Specification**: none
- **Related Mock Contract**: none

---

## Context & Background

While the owner talks, Anygoshi already leans in, keeps still, ripples with the loudness of the voice and nods in pauses (`being.ts`, `followVoices`). The microphone is always open and `VoiceListener` (`recording.ts`) cuts the audio into utterances: it measures only loudness per chunk, starts recording on voice above the noise floor and ends after a pause. The reply is generated only after the utterance ends. Nothing distinguishes laughter from speech.

---

## Problem Statement

### 1. Laughter is just noise

A laugh raises the level like any voice, so the body only leans in and ripples. A companion who wants the owner's company should share the joy at the moment it happens.

### 2. Reaction arrives too late

The only way the body can react today is in the reply, after the pause and the model round trip, when the moment has passed.

---

## Solution

Detect laughter locally and instantly from the loudness stream, and play a small reflex in the body, with no model call.

1. In `recording.ts`, while recording, keep a short window of recent chunk levels and detect laughter as a rhythm: at least three loudness bursts about 0.15 to 0.3 seconds apart, with dips between them (the "ha ha ha" pattern), over about 1 second. Expose a new event `onLaugh()` with a cooldown of about 6 seconds.
2. In `being.ts`, add `laugh()`: set a short laughing state of about 1.5 seconds that raises `eyeSmile`, adds a quick bounce, a small shake of the body, a few sparks, and a small raise in the happy and close mood.
3. In `voice-control.ts`, wire `onLaugh` to `being.laugh()` only while Anygoshi is listening, never while speaking or held.
4. Tell the model in the turn note that the owner laughed during the turn, so the reply can acknowledge it.

---

## Practical Gains & Operational Outcomes

1. **Shared joy**:
   - *Before*: A laugh is treated as loudness.
   - *Now*: The body smiles back within a fraction of a second.

2. **Presence**:
   - *Before*: Reactions only come after the model replies.
   - *Now*: A local reflex reacts live, like the listening nod.

3. **Reply awareness**:
   - *Before*: The model cannot know the owner laughed.
   - *Now*: The note tells it, so it can join the joke.

---

## User Stories

- [ ] 1. As the owner, I want Anygoshi to smile and bounce when I laugh, so that it feels like it shares the moment.
- [ ] 2. As the owner, I want normal speech not to trigger it, so that it does not look random.
- [ ] 3. As the owner, I want it not to react to its own voice, so that it stays believable.

---

## Architecture Gate

### 1. Bounded Context & Ubiquitous Language
- **Context**: Renderer, listening
- **Package Ownership**: `src/renderer/recording.ts` (detection), `src/renderer/being.ts` (reflex), `src/renderer/voice-control.ts` (wiring), `src/mood.ts` or the turn note builder (note to the model)
- **Ubiquitous Terms**:
  - `laugh burst`: a short rise of loudness followed by a dip.
  - `laugh`: three or more bursts in about one second.

### 2. Aggregate Root & State Transitions
- **Entities & State Machine**: listener states stay the same; detection is a pure function of recent levels.
- **Invariants**: no laugh while held or speaking; cooldown respected; the laugh never delays or cancels an utterance.

### 3. Commands, Queries & Domain Ports
```ts
type ListenerEvents = {
  onLaugh(): void;
};
function detectLaugh(levels: number[], chunkSeconds: number): boolean;
```

---

## Implementation Decisions

1. Put `detectLaugh` in its own small file as a pure function so it can be tested with synthetic level series.
2. Thresholds are relative to the adaptive noise floor already kept in `VoiceListener`.
3. The reflex reuses existing posture and spark mechanisms; no new model output.
4. Files stay under 500 lines.

---

## Testing Decisions

### Unit & Profile Tests
- A series of rhythmic bursts is detected as laughter.
- Steady speech levels, a single loud word and silence are not.
- The cooldown blocks a second detection.
- Coverage: at least 80% of the statements this specification adds or changes.

### Integration & Contract Tests
- While held or speaking, `onLaugh` does not fire.

### Error Safety & UI Tests
- A failed detection never affects recording or sending the utterance.

### Regression Tests
- Utterance cutting, nods and leaning behave exactly as before.

---

## Acceptance Criteria

- [ ] 1. A real laugh into the microphone triggers the smile reflex within about half a second.
- [ ] 2. Ordinary speech rarely triggers it.
- [ ] 3. The turn note mentions the laugh when it happened.
- [ ] 4. All tests pass.

---

## Out of Scope

- Recognizing other sounds such as sighs or claps.
- Face-based smile detection through the camera.
- Machine learning audio classifiers.

---

## Further Notes

Start with the simple rhythm heuristic. If it gives too many false positives, a later spec can add spectral features or a small classifier.
