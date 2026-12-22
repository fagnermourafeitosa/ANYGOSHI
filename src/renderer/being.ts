// Anygoshi's own body: a neural network in a sphere, with two eyes in front.
// Everything is made of the swarm's particles, computed every frame: a few
// hundred are nodes, most sit along the links between them, and pulses of light
// run along those links.
//
// Two layers drive it:
//   - reflexes, here, every frame: breathing, blinking, looking around, looking
//     at the person (camera) or the pointer, swaying with the phrases of its own
//     speech, and listening: turning to the person when they start to talk,
//     leaning in, keeping still and nodding in their pauses;
//   - intent, from Claude: each reply carries a score of postures, gazes and
//     animations timed to its words. The animations are code Claude writes; they
//     run in a worker (see animation-host.ts) that deforms the projected nodes
//     and moves the body as a whole.
// Between them sits the mood (see mood.ts), which lasts a few minutes after each
// reply and tints the reflexes and the resting posture without choosing anything.
import { createNoise3D } from 'simplex-noise';
import { fade, type Mood, moodBaseline } from '../mood';
import { type Animation, type Gaze, type KnownAnimation, type Posture, postureRanges } from '../voice';
import { AnimationHost } from './animation-host';
import { Play, heart } from './company/play';
import type { Game, Habits } from '../habits';
import { Touch } from './touch';
import type { Pointer } from './particles/presence';
import { matchTargets, type Point } from './particles/shape';
import type { Particle } from './particles/swarm';

import { IdleLife, type IdleShift } from './idle/life';
import { ReunionBody } from './company/reunion-body';
import { reactions } from './reactions';
import { Reactions, type Trigger, type TriggerDetail, triggerCategories } from './reactions/reaction';
import { Clock } from './reactions/time';

const noise = createNoise3D();
const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const approach = (current: number, target: number, dt: number, time: number) =>
  current + (target - current) * (1 - Math.exp(-dt / time));
const smoothstep = (low: number, high: number, value: number) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};

/** `thinking`: working it out on its own (transcribing, an addon); `asking`: Claude is answering. */
export type Activity = 'idle' | 'listening' | 'thinking' | 'asking' | 'speaking';

/** Where the person's face is in the camera image, normalized to 0–1. */
export interface SeenFace {
  x: number;
  y: number;
  size: number;
}

/** Neutral posture. Its meaning, value by value, is in the prompt. */
const rest: Posture = {
  size: 1, energy: 0.25, stretch: 1, glow: 0.6, spin: 0.22, pulses: 3, bounce: 0, tilt: 0,
  eyeOpen: 1, eyeSize: 1, eyeSmile: 0, eyeSlant: 0, asymmetry: 0, x: 0, y: 0,
};

/** Directed gazes, in the same units as looking at the pointer (-1 to 1). */
const gazeTargets: Record<Exclude<Gaze, 'you'>, [number, number]> = {
  up: [0, -0.75], down: [0, 0.7], left: [-0.8, 0], right: [0.8, 0],
  up_left: [-0.6, -0.65], up_right: [0.6, -0.65], vacant: [0.25, 0.35],
};

const activityShifts: Record<Activity, Partial<Posture>> = {
  idle: {},
  // Listening, it holds still: the ripple of the person's voice is the only stir.
  listening: { size: 0.03, energy: -0.08, pulses: 2, eyeOpen: 0.12 },
  thinking: { energy: 0.2, spin: 0.7, pulses: 16, glow: -0.05, eyeOpen: -0.15 },
  // Asking Claude: the whole web lit with signals, turning, brighter, the eyes sweeping.
  asking: { energy: 0.35, spin: 1.3, pulses: 25, glow: 0.15, eyeOpen: -0.1, size: 0.03 },
  speaking: { energy: 0.1 },
};

const nodeCount = 170;
const eyeParticles = 380;
const bodyRadius = 82;
// A blink closes fast, holds an instant and opens more slowly, as eyelids do.
const blinkClose = 0.09;
const blinkHold = 0.04;
const blinkOpen = 0.17;
const blinkDuration = blinkClose + blinkHold + blinkOpen;
const pulseSpeed = 2.2;
// Particles thrown off as sparks fly free for a while, then the springs pull them back.
const sparkDrag = 1.1;
const sparkGravity = 70;
// Targets ease into this radius around the center instead of piling on the screen's edge.
const softEdge = 118;
const softRoom = 24;
// The screen is tiny: each posture value is exaggerated on its way to the pixels, or it would not show.
const amplify = (value: number, neutral: number, gain: number) => neutral + (value - neutral) * gain;

/** Pulls a point that would leave the screen back inside a circle, softly. */
const softLimit = (x: number, y: number): [number, number] => {
  const size = Math.hypot(x, y);
  if (size <= softEdge) return [x, y];
  const limited = softEdge + softRoom * Math.tanh((size - softEdge) / softRoom);
  return [x * limited / size, y * limited / size];
};

/** Nodes spread over a slightly irregular sphere, linked to their near neighbors. */
function buildNetwork() {
  const nodes = new Float32Array(nodeCount * 3);
  for (let i = 0; i < nodeCount; i++) {
    const y = 1 - 2 * (i + 0.5) / nodeCount;
    const ring = Math.sqrt(1 - y * y);
    const angle = i * 2.399963;
    const radius = 0.86 + Math.random() * 0.18;
    nodes.set([Math.cos(angle) * ring * radius, y * radius, Math.sin(angle) * ring * radius], i * 3);
  }
  const links: [number, number][] = [];
  for (let a = 0; a < nodeCount; a++) {
    for (let b = a + 1; b < nodeCount; b++) {
      const dx = nodes[a * 3] - nodes[b * 3];
      const dy = nodes[a * 3 + 1] - nodes[b * 3 + 1];
      const dz = nodes[a * 3 + 2] - nodes[b * 3 + 2];
      if (dx * dx + dy * dy + dz * dz < 0.095) links.push([a, b]);
    }
  }
  return { nodes, links };
}

export class Being {
  private readonly posture: Posture = { ...rest };
  private readonly pose: Posture = { ...rest };
  private directedGaze?: Exclude<Gaze, 'you'>;
  private activity: Activity = 'idle';
  private time = 0;
  // The mood as of `feltAt`, faded every frame toward the baseline.
  private feeling: Mood = { ...moodBaseline };
  private feltAt = 0;
  private mood: Mood = { ...moodBaseline };
  // Its own resting mood, where the feelings settle; it drifts over many conversations.
  private baseline: Mood = { ...moodBaseline };
  private spinAngle = 0;
  private arrival = 0;
  // Leaving to become something else, and how shut the eyes are for it (0 to 1).
  private departing = false;
  private shut = 0;
  // Set when the body forms again: the next step hands each place to the nearest particle.
  private rematch = false;
  private readonly animations = new AnimationHost();
  // Life in the silence (idle.ts), and what it was doing when the owner last spoke.
  private readonly idle = new IdleLife();
  private readonly touch = new Touch();
  private readonly play = new Play();
  onPlay?: (game: Game) => void;

  setHabits(habits: Habits): void {
    this.idle.habits = habits;
  }

  private idleShift: IdleShift = { posture: {} };
  // Reactions to what happens (see reactions/): the one playing adds to the idle shift.
  private readonly reactions = new Reactions(reactions);
  private readonly clock = new Clock();
  private reactionLook?: [number, number];
  private untilClock = 0;
  // How long Claude has been answering, and when the next sign of impatience is due.
  private askingFor = 0;
  private impatientAt = 4.5;
  // The owner's face: since when it has been in view, which side it is on, whether it is very close.
  private faceSince?: number;
  private faceSide = 1;
  private faceClose = false;
  private stareAfter = 45;
  private idleNote?: string;
  // Missing the owner and seeing them again (company/).
  private readonly reunion = new ReunionBody();
  private reunionShift: Partial<Posture> = {};

  // The eyes reach where they look first; the head turns after them, slower.
  private gazeX = 0;
  private gazeY = 0;
  private headX = 0;
  private headY = 0;
  private lookX = 0;
  private lookY = 0;
  private untilGlance = 1;
  // Small quick jumps of the eyes alone, as living eyes never hold perfectly still.
  private dartX = 0;
  private dartY = 0;
  private untilDart = 1;
  private dartAt = -1;
  // Glances back at the person: often while speaking, and after finishing a gesture.
  private untilContact = 4;
  private contactUntil = 0;
  private wasAnimating = false;
  private face?: SeenFace & { seen: number };

  private untilBlink = 1.5 + Math.random() * 2;
  private blinkTime = -1;
  private blinkAgain = false;

  private speech?: number;
  private speechLoudest = 0.05;
  private voice = 0;
  private voicePeak = 0;
  // A short kick on each stressed syllable of its own speech: it nods along as it talks.
  private beat = 0;
  private heard?: number;
  private heardLoudest = 0.02;
  private hearing = 0;
  // Speaking, the body sways with its phrases: each phrase leans a new way and
  // the pauses bring it back, as people move while they talk.
  private talk = 0;
  private silentFor = 1;
  private lean = { x: 0, y: 0, roll: 0 };
  private leanGoal = { x: 0, y: 0, roll: 0 };
  // Listening: when the person started, how long they have spoken and paused,
  // the last nod and how far it leans in.
  private attentionAt = -10;
  private spokeFor = 0;
  private pausedFor = 0;
  private nodAt = -10;
  private leanIn = 0;

  private readonly network = buildNetwork();
  // Screen position and depth (0 back, 1 front) of each node, every frame.
  private readonly nodeX = new Float32Array(nodeCount);
  private readonly nodeY = new Float32Array(nodeCount);
  private readonly nodeDepth = new Float32Array(nodeCount);
  private readonly nodeGlow = new Float32Array(nodeCount).fill(1);
  // Where the pulse on each link is (0–1), or -1 when there is none.
  private readonly pulse: Float32Array;
  private pulseDebt = 0;

  // Fixed per particle: an eye point (u, v in the unit disk), a node (u = index),
  // or a spot along a link (u = link, v = position along it).
  private readonly role: Uint8Array;
  private readonly u: Float32Array;
  private readonly v: Float32Array;
  private readonly stiffness: Float32Array;
  // Per particle: where it sits on the ring, and until when it flies free as a spark.
  private readonly ringAngle: Float32Array;
  private readonly ringLift: Float32Array;
  private readonly freeUntil: Float32Array;
  private readonly freeLife: Float32Array;

  constructor(private readonly particles: Particle[], private readonly width: number, private readonly height: number) {
    const count = particles.length;
    this.pulse = new Float32Array(this.network.links.length).fill(-1);
    this.role = new Uint8Array(count);
    this.u = new Float32Array(count);
    this.v = new Float32Array(count);
    this.stiffness = new Float32Array(count);
    this.ringAngle = Float32Array.from({ length: count }, () => Math.random() * Math.PI * 2);
    this.ringLift = Float32Array.from({ length: count }, () => (Math.random() - 0.5) * 0.12);
    this.freeUntil = new Float32Array(count);
    this.freeLife = new Float32Array(count).fill(1);
    for (let i = 0; i < count; i++) {
      if (i < eyeParticles * 2) {
        // A uniform point in the unit disk: the eye reads as one solid shape.
        const angle = Math.random() * Math.PI * 2;
        const radius = Math.sqrt(Math.random());
        this.u[i] = Math.cos(angle) * radius;
        this.v[i] = Math.sin(angle) * radius;
        this.stiffness[i] = 300 + Math.random() * 120;
      } else if (i < eyeParticles * 2 + nodeCount) {
        this.role[i] = 1;
        this.u[i] = i - eyeParticles * 2;
        this.stiffness[i] = 90 + Math.random() * 40;
      } else {
        this.role[i] = 2;
        this.u[i] = Math.floor(Math.random() * this.network.links.length);
        this.v[i] = 0.08 + Math.random() * 0.84;
        this.stiffness[i] = 60 + Math.random() * 50;
      }
    }
  }

  /**
   * Called when the body forms again, so particles gather softly instead of
   * snapping. Each particle takes the place in the body nearest to where it is,
   * the eyes form first and open once they are there.
   */
  enter(): void {
    this.arrival = 0;
    this.departing = false;
    this.shut = 1;
    this.rematch = true;
  }

  /** About to become something else: the eyes close, the last thing the body does. */
  leave(): void {
    this.departing = true;
  }

  /** The change was called off before the particles left: the eyes open again. */
  stay(): void {
    this.departing = false;
  }

  /** The posture to ease toward. Every value is clamped to its range. */
  setPose(posture: Posture): void {
    for (const name of Object.keys(postureRanges) as (keyof Posture)[]) {
      const value = posture?.[name];
      if (typeof value !== 'number' || !Number.isFinite(value)) continue;
      const [low, high] = postureRanges[name];
      this.pose[name] = clamp(value, low, high);
    }
    // A change of expression often starts with a blink.
    if (this.blinkTime < 0 && Math.random() < 0.4) this.startBlink();
  }

  /** Back to the neutral posture, looking at the person. */
  relax(): void {
    Object.assign(this.pose, rest);
    this.directedGaze = undefined;
  }

  /** Runs an animation Claude wrote (or one it named) on top of everything else. */
  animate(animation: Animation): void {
    this.animations.start(animation);
  }

  /** Stops every animation, as when the body turns into something else. */
  /** Lets go of held animations by name; "*" means all. */
  releaseAnimations(names: string[]): void {
    this.animations.release(names);
  }

  stopAnimations(): void {
    this.animations.stop();
    this.freeUntil.fill(0);
  }

  /** Forgets the animations Claude named in this conversation. */
  forgetAnimations(): void {
    this.animations.reset();
  }

  /** Where to look: at the person ("you"), or in a direction. */
  lookTo(gaze: Gaze): void {
    this.directedGaze = gaze in gazeTargets ? gaze as Exclude<Gaze, 'you'> : undefined;
  }

  /** The mood now, faded. */
  get currentMood(): Mood {
    return this.mood;
  }

  /** What it is doing now. */
  get currentActivity(): Activity {
    return this.activity;
  }

  /** Its resting mood, where the feelings settle. */
  setBaseline(baseline: Mood): void {
    this.baseline = { ...baseline };
  }

  /** Animations it made in earlier conversations, to reuse by name. */
  learnAnimations(animations: KnownAnimation[]): void {
    this.animations.learn(animations);
  }

  /** The mood right after a reply; it fades on its own from here. */
  setMood(mood: Mood): void {
    this.feeling = { ...mood };
    this.feltAt = this.time;
  }

  /** What it was doing on its own when the owner last started talking, once. */
  takeIdleNote(): string | undefined {
    const reacted = this.reactions.takeNote(this.time);
    const parts = [this.idleNote, reacted && `a moment ago you were ${reacted}.`].filter(Boolean);
    this.idleNote = undefined;
    return parts.length ? parts.join(' ') : undefined;
  }

  /**
   * Something happened. The catalog picks the reaction by mood; nothing plays
   * while an addon holds the screen, and the clock and the camera only get an
   * answer when it is awake with nothing else to do.
   */
  react(trigger: Trigger, detail?: TriggerDetail): void {
    if (this.focus || this.compactGoal) return;
    const category = triggerCategories[trigger];
    if ((category === 'time' || category === 'presence') && (this.activity !== 'idle' || this.idle.dozing)) return;
    this.reactions.react(trigger, this.time, this.mood, detail);
  }

  /** How a reply moved the mood, feeling by feeling (-0.6 to 0.6): the strongest one shows at once. */
  feel(change: Partial<Mood>): void {
    const moved: [number, Trigger, Trigger][] = [
      [change.happy ?? 0, 'happier', 'sadder'],
      [change.excited ?? 0, 'livelier', 'calmer'],
      [change.close ?? 0, 'closer', 'hurt'],
      [change.confident ?? 0, 'prouder', 'humbler'],
    ];
    const [amount, up, down] = moved.reduce((most, next) => Math.abs(next[0]) > Math.abs(most[0]) ? next : most);
    if (Number.isFinite(amount) && Math.abs(amount) >= 0.12) this.react(amount > 0 ? up : down);
  }

  setActivity(activity: Activity): void {
    // Interrupted in its own quiet: it wakes, reacts, and remembers what it was doing.
    if (activity === 'listening' && this.activity === 'idle') {
      const dozing = this.idle.dozing;
      // Spoken to after a long quiet, and awake: it perks up.
      if (!dozing && this.idle.quiet > 45) this.react('called');
      this.idleNote = this.idle.interrupt(this.time, this.mood);
      if (dozing) {
        this.startBlink();
        this.blinkAgain = true;
      }
    }
    // The person started talking: it turns to them, eyes widening a little.
    if (activity === 'listening' && this.activity !== 'listening') {
      this.attentionAt = this.time;
      this.spokeFor = 0;
      this.pausedFor = 0;
      if (this.blinkTime < 0 && Math.random() < 0.5) this.startBlink();
    }
    this.activity = activity;
  }

  /** Loudness of its own speech right now, or undefined when silent. */
  setSpeech(level: number | undefined): void {
    this.speech = level;
    if (level !== undefined) this.speechLoudest = Math.max(level, this.speechLoudest * 0.997, 0.02);
  }

  /** Loudness of the person's voice while listening, or undefined when not listening. */
  hear(level: number | undefined): void {
    this.heard = level;
    if (level !== undefined) this.heardLoudest = Math.max(level, this.heardLoudest * 0.995, 0.01);
  }

  // Focusing with the owner: none of its own actions in the silence.
  private focus = false;

  setFocus(focus: boolean): void {
    this.focus = focus;
  }

  get focused(): boolean {
    return this.focus;
  }

  // Making room on screen for an addon: 0 full size, 1 shrunk to the middle.
  private compactGoal = 0;
  private compact = 0;

  setCompact(compact: boolean): void {
    this.compactGoal = compact ? 1 : 0;
  }

  /** How much it misses the owner, 0 to 1. */
  setLonging(level: number): void {
    this.reunion.setLonging(level);
  }

  activate(): void {
    if (this.activity !== 'idle' || this.focus) return;
    this.idle.wake();
    const morning = this.clock.activate(new Date());
    if (morning) this.react(morning);
  }

  private onTouchStarted(): void {
    this.idle.wake();
    this.fire(12);
  }

  private onCaress(): void {
    this.throwSparks(0.055, 0);
    this.fire(22);
  }

  /** The owner came back into view: it wakes, looks at them and lights up. */
  meetOwner(longing: number): void {
    this.idle.wake();
    this.reunion.meet(this.time, longing);
    // Left alone for long and hurt by it: the welcome comes with a sulk.
    if (longing >= 0.75 && this.mood.close < 0) this.react('left_alone');
    this.contactUntil = this.time + 2.5;
    this.startBlink();
  }

  /** The person's face from the camera, or undefined when nobody is in view. */
  see(face: SeenFace | undefined): void {
    if (face) this.face = { ...face, seen: this.time };
  }

  step(dt: number, pointer: Pointer | undefined, reducedMotion: boolean): void {
    this.time += dt;
    this.mood = fade(this.feeling, this.time - this.feltAt, this.baseline);
    this.arrival = Math.min(1, this.arrival + dt / 1.4);
    // Eyes shut to leave, and stay shut on the way back until they have formed.
    const forming = this.arrival < 0.3;
    this.shut = approach(this.shut, this.departing || forming ? 1 : 0, dt, this.departing ? 0.05 : 0.12);
    const free = this.activity === 'idle' && this.speech === undefined && !this.animations.gesturing && !this.focus;
    const p = this.posture;
    const playful = free && !reducedMotion && this.compact < 0.1 && this.compactGoal === 0;
    // Hit-test the visible particles, which trail their spring targets on a fast sweep.
    const spark = this.idleShift.spark;
    if (spark && pointer?.pressed && spark.amount > 0.8) {
      let x = 0, y = 0;
      for (const point of this.particles.slice(-54)) { x += point.x; y += point.y; }
      spark.x = x / 54 - this.width / 2;
      spark.y = y / 54 - this.height / 2;
    }
    const caught = this.play.intercept(pointer, spark, this.width / 2, this.height / 2, this.time, playful);
    this.touch.step(dt, this.time, caught ? undefined : pointer, this.width / 2 + p.x * 59, this.height / 2 + p.y * 59,
      bodyRadius * p.size, playful, this.mood.close);
    this.play.step(this.time, this.touch, playful);
    if (this.play.learned) this.onPlay?.(this.play.learned);
    if (this.play.flash) this.fire(28);
    if (this.play.learned === 'firefly') {
      this.idle.wake();
      this.throwSparks(0.09, 0);
    }
    if (this.touch.contact) this.onTouchStarted();
    if (this.touch.reward) this.onCaress();
    // During the chase a hovering pointer should not scare the light away.
    const following = this.idle.playingWithLight && !this.touch.down;
    const occupied = this.play.busy || (!following && Boolean(this.touch.gaze));
    this.idleShift = this.idle.step(dt, this.time, free, this.mood, reducedMotion || occupied);
    this.notice(dt);
    if (reducedMotion) this.reactions.stop();
    const reaction = this.reactions.step(this.time);
    this.reactionLook = reaction?.look;
    if (reaction) {
      const posture = { ...this.idleShift.posture };
      for (const key of Object.keys(reaction.posture) as (keyof Posture)[]) posture[key] = (posture[key] ?? 0) + reaction.posture[key]!;
      this.idleShift = { posture, look: this.idleShift.look, spark: reaction.spark ?? this.idleShift.spark, burst: reaction.burst ?? this.idleShift.burst };
    }
    if (this.idleShift.burst) this.throwSparks(...this.idleShift.burst);
    this.reunionShift = this.reunion.step(this.time);
    // Shrinking and growing back take about a second.
    this.compact += (this.compactGoal - this.compact) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 4));
    this.ease(dt, reducedMotion);
    this.look(dt, this.idleShift.spark ? undefined : this.touch.gaze);
    this.blink(dt);

    const target = this.speech === undefined ? 0 : clamp(this.speech / this.speechLoudest);
    this.voice = approach(this.voice, target, dt, target > this.voice ? 0.03 : 0.09);
    const heard = this.heard === undefined ? 0 : clamp(this.heard / this.heardLoudest);
    this.hearing = approach(this.hearing, heard, dt, heard > this.hearing ? 0.04 : 0.15);

    // Syllables fire pulses: its own voice outward, the person's voice inward.
    this.beat *= Math.exp(-dt / 0.12);
    if (this.voice > this.voicePeak + 0.25) {
      this.fire(3);
      this.beat = Math.min(1, this.beat + this.voice);
    }
    this.voicePeak = Math.max(this.voice, this.voicePeak - dt * 2);
    this.followVoices(dt);
    this.pulseDebt += dt * (this.posture.pulses + this.hearing * 14);
    if (this.pulseDebt >= 1) this.fire(Math.floor(this.pulseDebt));
    this.pulseDebt %= 1;
    for (let link = 0; link < this.pulse.length; link++) {
      if (this.pulse[link] < 0) continue;
      this.pulse[link] += dt * pulseSpeed;
      if (this.pulse[link] > 1) this.pulse[link] = -1;
    }

    for (const [amount, direction] of this.animations.sparks.splice(0)) this.throwSparks(amount, direction);
    this.move(dt);
  }

  /** Notices what happens by itself, with no adapter to say so: a long wait, the owner's face, the clock. */
  private notice(dt: number): void {
    if (this.activity === 'asking') {
      this.askingFor += dt;
      if (this.askingFor > this.impatientAt) {
        this.impatientAt += 7;
        this.react('waiting');
      }
    } else {
      this.askingFor = 0;
      this.impatientAt = 4.5;
    }

    const face = this.face && this.time - this.face.seen < 1 ? this.face : undefined;
    if (face) {
      this.faceSince ??= this.time;
      // The camera faces the person, so their right is the image's left.
      this.faceSide = face.x < 0.5 ? 1 : -1;
      if (!this.faceClose && face.size > 0.45) {
        this.faceClose = true;
        this.react('face_near');
      } else if (face.size < 0.36) {
        this.faceClose = false;
      }
      if (this.activity === 'idle' && this.time - this.faceSince > this.stareAfter) {
        this.stareAfter = this.time - this.faceSince + 120 + Math.random() * 60;
        this.react('stared_at');
      }
    } else if (this.faceSince !== undefined && this.face && this.time - this.face.seen > 2.5) {
      if (this.face.seen - this.faceSince > 5) this.react('face_gone', { side: this.faceSide });
      this.faceSince = undefined;
      this.faceClose = false;
      this.stareAfter = 45;
    }

    if ((this.untilClock -= dt) <= 0) {
      this.untilClock = 10;
      const turned = this.clock.tick(new Date());
      if (turned) this.react(turned);
    }
  }

  /** Throws link particles off the body, mostly toward `direction` (degrees, 0 up). */
  private throwSparks(amount: number, direction: number): void {
    const angle = direction * Math.PI / 180;
    const biasX = Math.sin(angle);
    const biasY = -Math.cos(angle);
    const centerX = this.width / 2;
    const centerY = this.height / 2;
    const first = eyeParticles * 2 + nodeCount;
    for (let n = Math.round(900 * amount); n > 0; n--) {
      const i = first + Math.floor(Math.random() * (this.particles.length - first));
      const particle = this.particles[i];
      const away = Math.atan2(particle.y - centerY, particle.x - centerX);
      let x = Math.cos(away) + biasX * 1.3;
      let y = Math.sin(away) + biasY * 1.3;
      const length = Math.hypot(x, y) || 1;
      const speed = (110 + Math.random() * 230) * (0.5 + 0.5 * amount);
      x = x / length + (Math.random() - 0.5) * 0.5;
      y = y / length + (Math.random() - 0.5) * 0.5;
      particle.vx = x * speed;
      particle.vy = y * speed;
      this.freeLife[i] = 1.6 + Math.random() * 1.2;
      this.freeUntil[i] = this.time + this.freeLife[i];
    }
  }

  private fire(count: number): void {
    for (let i = 0; i < count; i++) {
      const link = Math.floor(Math.random() * this.pulse.length);
      if (this.pulse[link] < 0) this.pulse[link] = 0;
    }
  }

  private ease(dt: number, reducedMotion: boolean): void {
    const shift = activityShifts[this.activity];
    // The mood leans the posture a little: joy smiles and glows, sadness droops,
    // excitement stirs, boredom settles, pride stands taller.
    const { happy, excited, confident } = this.mood;
    const tint: Partial<Posture> = {
      eyeSmile: 0.15 * Math.max(0, happy),
      glow: 0.12 * happy,
      energy: 0.12 * excited,
      eyeOpen: 0.1 * excited,
      size: 0.04 * confident + 0.03 * Math.min(0, happy),
      eyeSlant: -0.25 * Math.max(0, -happy),
    };
    for (const key of Object.keys(rest) as (keyof Posture)[]) {
      const [low, high] = postureRanges[key];
      let goal = clamp(this.pose[key] + (shift[key] ?? 0) + (tint[key] ?? 0) + (this.idleShift.posture[key] ?? 0) + (this.reunionShift[key] ?? 0) + (this.touch.posture[key] ?? 0) + (this.play.posture[key] ?? 0), low, high);
      if (reducedMotion && (key === 'energy' || key === 'spin' || key === 'bounce' || key === 'pulses')) goal = 0;
      this.posture[key] = approach(this.posture[key], goal, dt, this.touch.gaze?.pressed || this.play.busy ? 0.1 : 0.32);
    }
    this.spinAngle += this.posture.spin * dt;
  }

  /** The body following voices: its own phrases while speaking, the person's while listening. */
  private followVoices(dt: number): void {
    const { happy, excited, close } = this.mood;

    // Its own voice: a new phrase after a pause leans somewhere new; pauses settle.
    const sounding = this.voice > 0.15;
    if (sounding && this.silentFor > 0.35 && this.activity === 'speaking') {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.leanGoal = {
        x: side * (0.3 + Math.random() * 0.7),
        y: (Math.random() - 0.6) * 0.6,
        roll: -side * (0.2 + Math.random() * 0.8),
      };
    }
    this.silentFor = sounding ? 0 : this.silentFor + dt;
    if (this.silentFor > 0.4 || this.activity !== 'speaking') this.leanGoal = { x: 0, y: 0, roll: 0 };
    // Excited, it moves more as it talks; sad or hurt, it barely moves.
    const swing = (1 + 0.5 * Math.max(0, excited)) * (1 - 0.6 * Math.max(0, -happy)) * (1 - 0.5 * Math.max(0, -close));
    for (const axis of ['x', 'y', 'roll'] as const) {
      this.lean[axis] = approach(this.lean[axis], this.leanGoal[axis] * swing, dt, 0.35);
    }
    this.talk = approach(this.talk, this.activity === 'speaking' ? this.voice * swing : 0, dt, 0.6);

    // The person's voice: lean in and keep still; in a pause after a while
    // of talking, often a small nod, the body's "uh-huh".
    if (this.activity === 'listening') {
      const talking = this.hearing > 0.2;
      const pausedBefore = this.pausedFor;
      this.pausedFor = talking ? 0 : this.pausedFor + dt;
      if (talking) this.spokeFor += dt;
      if (pausedBefore < 0.25 && this.pausedFor >= 0.25 && this.spokeFor > 1.2 && this.time - this.nodAt > 2.5) {
        if (Math.random() < 0.55 * (1 + 0.5 * close)) this.nodAt = this.time;
        this.spokeFor = 0;
      }
    }
    // Fond of the person it leans in more; hurt, it holds back.
    const leanGoal = this.activity === 'listening' ? clamp(1 + 0.4 * close - 1.5 * Math.max(0, -close), -0.5, 1.4) : 0;
    this.leanIn = approach(this.leanIn, leanGoal, dt, 0.4);
  }

  /** Picks where the eyes point: the pointer, the person, a thought, or around. */
  private look(dt: number, pointer: Point | undefined): void {
    const halfWidth = this.width / 2;
    const halfHeight = this.height / 2;
    const recentFace = this.face && this.time - this.face.seen < 1 ? this.face : undefined;
    this.untilGlance -= dt;
    const { happy, excited, close, confident } = this.mood;
    const downcast = 0.3 * Math.max(0, -close) + 0.2 * Math.max(0, -happy) + 0.25 * Math.max(0, -confident);
    // Excitement quickens the eyes; boredom slows them.
    const quickness = 1 - 0.25 * excited;

    // Finishing a gesture, it looks at the person to see how it landed.
    // Held shapes are not gestures: the eyes go on darting and glancing over them.
    const animating = this.animations.gesturing;
    if (this.wasAnimating && !animating && this.activity === 'speaking') this.contactUntil = this.time + 1 + Math.random() * 0.4;
    this.wasAnimating = animating;
    // Looking away while speaking, it keeps coming back to the person's eyes.
    if (this.activity === 'speaking' && this.directedGaze && this.directedGaze !== 'vacant' && (this.untilContact -= dt) <= 0) {
      this.contactUntil = this.time + 0.7 + Math.random() * 0.5;
      this.untilContact = 3 + Math.random() * 3;
    }
    const pondering = this.activity === 'thinking' || this.activity === 'asking';
    const contact = !pondering && this.time < this.contactUntil;

    if (contact) {
      this.lookX = recentFace ? clamp((0.5 - recentFace.x) * 2.6, -1, 1) : 0;
      this.lookY = recentFace ? clamp((recentFace.y - 0.42) * 2.2, -1, 1) : 0;
    } else if (this.activity === 'asking') {
      // Somewhere else, reading: the eyes sweep slowly from side to side, up high.
      this.lookX = Math.sin(this.time * 1.7) * 0.6;
      this.lookY = -0.5 + Math.sin(this.time * 0.9) * 0.08;
    } else if (this.activity === 'thinking') {
      // Looking up and aside, as if recalling something.
      if (this.untilGlance <= 0) {
        this.lookX = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.4);
        this.lookY = -0.55 - Math.random() * 0.3;
        this.untilGlance = 0.7 + Math.random() * 1.2;
      }
    } else if (this.activity === 'listening') {
      // Listening, it looks at the person: their face, or straight ahead.
      const jitter = this.untilGlance <= 0;
      if (jitter) this.untilGlance = 0.6 + Math.random();
      const microX = jitter ? (Math.random() - 0.5) * 0.06 : 0;
      const microY = jitter ? (Math.random() - 0.5) * 0.04 : 0;
      this.lookX = clamp((recentFace ? (0.5 - recentFace.x) * 2.6 : 0) + microX, -1, 1);
      this.lookY = clamp((recentFace ? (recentFace.y - 0.42) * 2.2 : 0) + microY, -1, 1);
    } else if (this.reactionLook) {
      // A reaction looks where it needs to.
      [this.lookX, this.lookY] = this.reactionLook;
    } else if (this.directedGaze && this.activity !== 'idle') {
      // Claude chose where to look; small drifts keep it from freezing.
      const [x, y] = gazeTargets[this.directedGaze];
      if (this.untilGlance <= 0) this.untilGlance = 0.5 + Math.random();
      this.lookX = x + Math.sin(this.time * 1.7) * 0.04;
      this.lookY = y + Math.cos(this.time * 1.3) * 0.03;
    } else if (pointer) {
      this.lookX = clamp((pointer.x - halfWidth) / halfWidth * 1.3, -1, 1);
      this.lookY = clamp((pointer.y - halfHeight) / halfHeight * 1.3, -1, 1);
    } else if (this.idleShift.look && this.activity === 'idle') {
      // Its own idea of where to look, in the silence.
      [this.lookX, this.lookY] = this.idleShift.look;
    } else if (recentFace) {
      // The camera faces the person, so their right is the image's left.
      const jitter = this.untilGlance <= 0;
      if (jitter) this.untilGlance = 0.6 + Math.random();
      const microX = jitter ? (Math.random() - 0.5) * 0.08 : 0;
      const microY = jitter ? (Math.random() - 0.5) * 0.06 : 0;
      this.lookX = clamp((0.5 - recentFace.x) * 2.6 + microX, -1, 1);
      this.lookY = clamp((recentFace.y - 0.42) * 2.2 + microY, -1, 1);
    } else if (this.untilGlance <= 0) {
      // Fond of the owner, it looks back at them more; bored, it looks around more.
      const center = Math.random() < 0.4 + 0.3 * Math.max(0, close);
      this.lookX = center ? 0 : (Math.random() - 0.5) * 1.4;
      this.lookY = center ? 0 : (Math.random() - 0.5) * 0.8;
      this.untilGlance = (1.2 + Math.random() * 2.8) * (1 + 0.4 * excited);
    }
    // Hurt, sad or embarrassed, it cannot quite hold the person's eyes.
    // Never accumulate the mood offset on a stationary target.
    const targetY = !contact && !pondering && !this.directedGaze
      ? clamp(this.lookY + downcast, -1, 1) : this.lookY;

    const jump = Math.hypot(this.lookX - this.gazeX, targetY - this.gazeY);
    // Big eye movements often come with a blink.
    if (jump > 0.6 && this.blinkTime < 0 && Math.random() < dt * 8) this.startBlink();
    this.gazeX = approach(this.gazeX, this.lookX, dt, 0.05 * quickness);
    this.gazeY = approach(this.gazeY, targetY, dt, 0.05 * quickness);
    this.headX = approach(this.headX, this.lookX, dt, 0.22 * quickness);
    this.headY = approach(this.headY, targetY, dt, 0.22 * quickness);

    // Darts: wider while the mind wanders, almost none while holding the person's eyes.
    const focused = contact || (!this.directedGaze && (recentFace !== undefined || this.activity === 'listening'));
    if ((this.untilDart -= dt) <= 0) {
      this.untilDart = (1 + Math.random() * 1.25) / (1 + 0.5 * Math.max(0, excited));
      if (!animating) {
        const reach = (focused ? 0.012 : 0.06) * (1 + 0.6 * Math.max(0, excited));
        const x = (Math.random() * 2 - 1) * reach;
        const y = (Math.random() * 2 - 1) * reach * 0.7;
        // A long jump squints the eyes for an instant, like a tiny blink.
        if (Math.hypot(x - this.dartX, y - this.dartY) > 0.04) this.dartAt = this.time;
        this.dartX = x;
        this.dartY = y;
      }
    }
  }

  /** How closed the eyelids are in the current blink, from 0 (open) to 1. */
  private closedness(): number {
    const time = this.blinkTime;
    if (time < 0) return 0;
    if (time < blinkClose) return smoothstep(0, blinkClose, time);
    if (time < blinkClose + blinkHold) return 1;
    return 1 - smoothstep(blinkClose + blinkHold, blinkDuration, time);
  }

  private startBlink(): void {
    this.blinkTime = 0;
    this.blinkAgain = Math.random() < 0.15;
  }

  private blink(dt: number): void {
    if (this.blinkTime >= 0) {
      this.blinkTime += dt;
      if (this.blinkTime >= blinkDuration) {
        this.blinkTime = -1;
        // People blink more while talking or listening than while idle.
        const engaged = this.activity === 'speaking' || this.activity === 'listening';
        const pace = 1 - 0.25 * this.mood.excited;
        this.untilBlink = this.blinkAgain ? 0.12 : (engaged ? 1.8 + Math.random() * 2.7 : 2.5 + Math.random() * 4.5) * pace;
        this.blinkAgain = false;
      }
    } else if ((this.untilBlink -= dt) <= 0) {
      this.startBlink();
    }
  }

  private move(dt: number): void {
    const p = this.posture;
    const t = this.time;
    // What Claude's animations do this frame (from the worker, one frame late).
    const motion = this.animations.body;
    const offsets = this.animations.offsets;
    const breath = 0.5 - 0.5 * Math.cos(Math.PI * 2 * t / 4.8);
    const beat = this.beat;
    // Turning to the person who starts talking: a quick perk that fades in half a second.
    const perk = Math.sin(Math.PI * clamp((t - this.attentionAt) / 0.5));
    // The listening nod: down and back up in half a second.
    const nod = Math.sin(Math.PI * clamp((t - this.nodAt) / 0.5));
    const { lean, talk, leanIn } = this;
    const sway = talk * Math.sin(t * 0.9);
    const room = this.compact;
    const scale = amplify(p.size, 1, 2.2) * motion.scale * (1 + 0.04 * leanIn) * (1 - 0.58 * room);
    const stretch = amplify(p.stretch, 1, 2.2);
    const radius = bodyRadius * scale * (1 + 0.03 * breath + 0.08 * this.voice + 0.06 * beat + 0.04 * this.hearing);
    // Keep the widest posture inside the screen.
    const radiusX = Math.min(112, radius / Math.sqrt(stretch));
    const radiusY = Math.min(112, radius * Math.sqrt(stretch));
    const hop = Math.abs(Math.sin(t * 5.2)) * p.bounce * 16;
    // Where Claude placed the body: it stays there, as far as the screen's edge allows.
    // Shrunk for an addon, it sits in the middle, a little high, wherever it was placed.
    const placeX = p.x * Math.max(0, this.width / 2 - radiusX - 6) * (1 - room);
    const placeY = p.y * Math.max(0, this.height / 2 - radiusY - 6) * (1 - room) - this.height * 0.05 * room;
    const centerX = this.width / 2 + placeX + this.headX * 4 + motion.x + lean.x * 5 + sway * 3;
    const centerY = this.height / 2 + placeY + 6 - breath * 1.5 - hop + this.headY * 3 + beat * 5 + motion.y
      + lean.y * 3 + leanIn * 3 + nod * 4 - perk * 3 - 19 * this.play.bounce;
    const tilt = p.tilt * 1.8 + motion.roll + Math.sin(t * 0.5) * 0.06 * p.energy + this.voice * Math.sin(t * 2.1) * 0.05
      + lean.roll * 0.12 + talk * Math.sin(t * 1.3) * 0.05;
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);

    // The network turns on its own and leans toward where it looks.
    const turn = motion.yaw;
    const yaw = this.spinAngle + this.headX * 0.45 + turn + lean.x * 0.18;
    const pitch = this.headY * 0.35 + Math.sin(t * 0.23) * 0.12 + beat * 0.35 + lean.y * 0.15 + leanIn * 0.08 + nod * 0.28;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const { nodes, links } = this.network;
    // Projected points for the animation worker: every node, then the two eye centers.
    const points = new Float32Array((nodeCount + 2) * 4);
    for (let n = 0; n < nodeCount; n++) {
      let x = nodes[n * 3];
      let y = nodes[n * 3 + 1];
      let z = nodes[n * 3 + 2];
      const swell = 1 + p.energy * 0.28 * noise(x * 1.4, y * 1.4, z * 1.4 + t * (0.4 + p.energy))
        + this.hearing * 0.12 * noise(x * 3, y * 3, t * 3) + this.voice * 0.1 * noise(x * 2, y * 2, t * 4);
      x *= swell;
      y *= swell;
      z *= swell;
      const rx = x * cy + z * sy;
      const rz = -x * sy + z * cy;
      const ry = y * cp - rz * sp;
      const depth = y * sp + rz * cp;
      const perspective = 2.6 / (2.6 - depth);
      const px = rx * perspective;
      const py = ry * perspective;
      points.set([px, py, clamp(depth, -1, 1), n], n * 4);
      this.nodeX[n] = (px + (offsets ? offsets[n * 3] : 0)) * radiusX;
      this.nodeY[n] = (py + (offsets ? offsets[n * 3 + 1] : 0)) * radiusY;
      this.nodeGlow[n] = offsets ? offsets[n * 3 + 2] : 1;
      this.nodeDepth[n] = clamp((depth + 1.05) / 2.1);
    }

    const closed = Math.max(this.closedness(), this.shut);
    const squint = this.dartAt >= 0 ? 0.25 * clamp(1 - (t - this.dartAt) / 0.1) : 0;
    const eyeSize = amplify(p.eyeSize, 1, 2);
    const eyeRadiusX = 0.12 * radiusX * eyeSize;
    const eyeRadiusY = 0.17 * radiusY * eyeSize * (1 + beat * 0.12);
    // Looking down, the eyes shrink and come closer; looking up, they open a little.
    const lookingDown = Math.max(0, this.gazeY);
    const vertical = this.gazeY < 0 ? 1 - 0.08 * this.gazeY : 1 - 0.12 * lookingDown;
    const eyes = [-1, 1].map((side, index) => {
      // The eyes sit on the front of the sphere; a turn carries them around the back.
      const around = Math.asin(side * 0.34 * (1 - 0.12 * lookingDown)) + turn;
      const facing = smoothstep(-0.15, 0.35, Math.cos(around));
      const baseX = Math.sin(around) + (this.gazeX * 0.2 + this.dartX) * facing;
      const baseY = -0.05 + this.gazeY * 0.15 + this.dartY;
      // The eye on the side it looks toward is nearer to the viewer, so a little bigger.
      const near = 1 + 0.08 * side * this.gazeX;
      // A closing eye flattens and widens, squash and stretch.
      const rx = eyeRadiusX * near * (1 + 0.25 * closed);
      const ry = eyeRadiusY * near * vertical;
      const slot = nodeCount + index;
      points.set([baseX, baseY, 1, -1], slot * 4);
      const opening = side === 1 ? motion.eyeRight : motion.eyeLeft;
      return {
        // Left eye first, in screen terms.
        x: (baseX + (offsets ? offsets[slot * 3] : 0)) * radiusX,
        y: (baseY + (offsets ? offsets[slot * 3 + 1] : 0)) * radiusY,
        facing,
        rx,
        ry,
        open: Math.max(0.04, facing * opening * p.eyeOpen * (1 + 0.25 * perk) * (1 - closed) * (1 - squint) * (1 - Math.max(0, side * p.asymmetry) * 0.45)),
        angle: -side * p.eyeSlant * 0.75,
      };
    });
    this.animations.frame(t, points);

    // Part of the links can leave the body to orbit it as a ring.
    const ring = clamp(motion.ring);
    const ringTurn = motion.ringTilt * Math.PI / 180;
    const ringCos = Math.cos(ringTurn);
    const ringSin = Math.sin(ringTurn);

    const gift = this.play.heart;
    const pulse = 1 + 0.075 * Math.max(0, Math.sin(t * 8)) ** 3;
    const heartY = -108 - 3 * Math.sin(t * 2.2);
    // Forming again, the eyes gather first and the web knits around them.
    const gatherEyes = 0.12 + 0.88 * Math.min(1, this.arrival * 2.4);
    const gatherWeb = 0.12 + 0.88 * smoothstep(0.1, 1, this.arrival);
    // The light of what it was fades into the body's as it gathers, not at once.
    const response = 1 - Math.exp(-(2.5 + 11.5 * this.arrival) * dt);
    // Places in the body, collected for one step when it forms again (see enter).
    const places = this.rematch ? new Float32Array(this.particles.length * 2) : undefined;
    const glow = Math.max(0.2, 0.6 + 0.6 * p.glow) * motion.glow;

    for (let i = 0; i < this.particles.length; i++) {
      const particle = this.particles[i];
      const flying = this.freeUntil[i] - this.time;
      if (flying > 0 && places) {
        places[i * 2] = particle.x;
        places[i * 2 + 1] = particle.y;
        continue;
      }
      if (flying > 0) {
        // A spark: flies on its own, slowing and falling, fading as it goes and vanishing at the edge.
        particle.vx *= Math.exp(-sparkDrag * dt);
        particle.vy = particle.vy * Math.exp(-sparkDrag * dt) + sparkGravity * dt;
        particle.x = clamp(particle.x + particle.vx * dt, 0, this.width - 0.001);
        particle.y = clamp(particle.y + particle.vy * dt, 0, this.height - 0.001);
        const out = Math.hypot(particle.x - this.width / 2, particle.y - this.height / 2) > softEdge + softRoom * 0.5;
        const light = out ? 0 : 0.2 + 0.8 * flying / this.freeLife[i];
        particle.intensity += (light - particle.intensity) * (out ? 1 - Math.exp(-30 * dt) : response);
        particle.radiusScale += (0.9 - particle.radiusScale) * response;
        continue;
      }
      let localX: number;
      let localY: number;
      let brightness: number;
      let size: number;
      const role = this.role[i];
      particle.eye = role === 0;

      if (role === 0) {
        const eye = eyes[i < eyeParticles ? 0 : 1];
        const u = this.u[i];
        const x = u * eye.rx;
        const y = this.v[i] * eye.ry * eye.open - p.eyeSmile * (1 - u * u) * eye.ry * 1.1;
        const ec = Math.cos(eye.angle);
        const es = Math.sin(eye.angle);
        localX = eye.x + x * ec - y * es;
        localY = eye.y + x * es + y * ec;
        brightness = eye.facing;
        size = 1.3;
      } else {
        let depth: number;
        let lit = 0;
        if (role === 1) {
          const n = this.u[i];
          localX = this.nodeX[n];
          localY = this.nodeY[n];
          depth = this.nodeDepth[n];
          brightness = (0.25 + 0.75 * depth * depth) * glow * this.nodeGlow[n];
          size = 0.9 + 1.1 * depth;
        } else {
          const link = this.u[i];
          const [a, b] = links[link];
          const s = this.v[i];
          localX = this.nodeX[a] + (this.nodeX[b] - this.nodeX[a]) * s;
          localY = this.nodeY[a] + (this.nodeY[b] - this.nodeY[a]) * s;
          depth = this.nodeDepth[a] + (this.nodeDepth[b] - this.nodeDepth[a]) * s;
          const at = this.pulse[link];
          if (at >= 0) lit = Math.max(0, 1 - Math.abs(at - s) * 7);
          const nodeGlow = this.nodeGlow[a] + (this.nodeGlow[b] - this.nodeGlow[a]) * s;
          brightness = ((0.05 + 0.3 * depth * depth) * glow + lit * (0.5 + 0.5 * depth)) * nodeGlow;
          size = 0.55 + 0.5 * depth + lit * 0.5;
          if (ring > 0 && i % 3 === 0) {
            const angle = this.ringAngle[i] + t * 1.4;
            const front = Math.sin(angle);
            const rx = Math.cos(angle) * 1.5 * radius;
            const ry = (front * 0.38 + this.ringLift[i]) * radius;
            localX += (rx * ringCos - ry * ringSin - localX) * ring;
            localY += (rx * ringSin + ry * ringCos - localY) * ring;
            depth += ((front + 1) / 2 - depth) * ring;
            brightness += ((0.15 + 0.6 * depth) * glow - brightness) * ring;
          }
        }
        brightness += this.voice * 0.25 * depth;
        // Dark sockets around the eyes make them read; they stay while blinking.
        for (const eye of eyes) {
          const dx = (localX - eye.x) / (eye.rx * 1.7);
          const dy = (localY - eye.y) / (eye.ry * 1.5);
          brightness *= 1 - eye.facing * 0.95 * (1 - smoothstep(0.6, 1, Math.hypot(dx, dy)));
        }
      }

      let [offsetX, offsetY] = softLimit(
        centerX - this.width / 2 + localX * cos - localY * sin,
        centerY - this.height / 2 + localX * sin + localY * cos,
      );
      const spark = this.idleShift.spark;
      if (spark && i >= this.particles.length - 54) {
        const a = spark.amount;
        const angle = i * 2.4 + t * 4;
        const orbit = 1.2 + (i % 11) ** 2 * 0.08;
        offsetX += (spark.x + orbit * Math.cos(angle) - offsetX) * a;
        offsetY += (spark.y + orbit * Math.sin(angle) - offsetY) * a;
        brightness += (1 - brightness) * a;
        size += (1.45 - size) * a;
      }
      if (gift && i >= this.particles.length - heart.length) {
        const point = heart[this.particles.length - 1 - i];
        offsetX += (point.x * pulse - offsetX) * gift;
        offsetY += (point.y * pulse + heartY - offsetY) * gift;
        brightness += (0.9 - brightness) * gift;
        size += (1.12 - size) * gift;
      }
      if (places) {
        places[i * 2] = this.width / 2 + offsetX;
        places[i * 2 + 1] = this.height / 2 + offsetY;
        continue;
      }
      const k = this.stiffness[i] * (role === 0 ? gatherEyes : gatherWeb);
      const damping = 2 * Math.sqrt(k) * (role === 0 ? 0.9 : 0.8);
      particle.vx += (k * (this.width / 2 + offsetX - particle.x) - damping * particle.vx) * dt;
      particle.vy += (k * (this.height / 2 + offsetY - particle.y) - damping * particle.vy) * dt;
      particle.x = clamp(particle.x + particle.vx * dt, 0, this.width - 0.001);
      particle.y = clamp(particle.y + particle.vy * dt, 0, this.height - 0.001);
      particle.intensity += (clamp(brightness) - particle.intensity) * response;
      particle.radiusScale += (size - particle.radiusScale) * response;
    }
    if (places) this.takePlaces(places);
  }

  /**
   * Hands each place in the body to the particle nearest to it. A particle's role
   * is fixed by its index, so the particles trade where they are instead: the
   * dots on screen stay where they were, and none has to cross the whole body.
   */
  private takePlaces(places: Float32Array): void {
    this.rematch = false;
    const wanted: Point[] = this.particles.map((_, i) => ({ x: places[i * 2], y: places[i * 2 + 1] }));
    const now = this.particles.map(({ x, y, vx, vy, intensity, radiusScale, color }) => ({ x, y, vx, vy, intensity, radiusScale, color }));
    const given = matchTargets(wanted, now) as typeof now;
    this.particles.forEach((particle, i) => Object.assign(particle, given[i]));
  }
}
