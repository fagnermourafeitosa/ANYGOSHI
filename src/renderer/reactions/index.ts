// Every reaction Anygoshi may answer with. Add new ones in their category's file.
import { feelingReactions } from './feeling';
import { presenceReactions } from './presence';
import type { Reaction } from './reaction';
import { timeReactions } from './time';
import { turnReactions } from './turn';

export const reactions: readonly Reaction[] = [...turnReactions, ...feelingReactions, ...presenceReactions, ...timeReactions];
