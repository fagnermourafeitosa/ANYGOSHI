// Every idle action Anygoshi may pick in the silence. Add new ones here.
import type { IdleAction } from '../action';
import { lookAround } from './look-around';
import { moodActions } from './moods';
import { firefly } from './firefly';
import { settle } from './settle';
import { sigh } from './sigh';
import { stretch } from './stretch';
import { wiggle } from './wiggle';

export const idleActions: readonly IdleAction[] = [settle, lookAround, stretch, sigh, wiggle, firefly, ...moodActions];
