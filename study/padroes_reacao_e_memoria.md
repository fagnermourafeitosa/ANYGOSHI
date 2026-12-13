# Como os companheiros guardam reações e conhecimento

From the 2026-12-13 research (full notes in the repo: STUDY_MERCH.md and study/). Almost nobody uses RAG for reactions. The pattern: **the LLM decides what** (emotion, intent, which action) and **a local library decides how** (the motion itself). RAG, when it appears, is for **memory** of the conversation and the user, not for gestures.

| Project | Who decides the reaction | Where the motion comes from |
|---|---|---|
| Reachy Mini (study/reachy_mini.md) | LLM calls tools (play_emotion, dance, move_head); a local per-sentence classifier adds automatic gestures; idle is picked locally, no LLM | Library of recorded clips: 82 files, shown to the LLM as 42 compact intents |
| Haru (study/haru_aint_misbehavin.md) | LLM inserts emojis in the text | Each emoji maps to a ready animated routine |
| IRIS (study/iris_maestro8484.md) | LLM emits a tag [EMOTION:x] | An editable table maps emotion to appearance |
| Anki Cozmo and the Vector robot (study/anki_cozmo_vector.md) | No LLM: continuous mood plus decision trees | 1000+ Maya animations grouped by trigger, picked by mood, with cooldown |
| GenEM (study/genem.md) | LLM | Generates code over the robot's primitives; learned behaviors become a skill library fed back into the prompt |
| Pepper (study/pepper_gestures_rlhf.md) | LLM | Generates per-joint code; human feedback becomes few-shot examples |

Memory (knowledge) takes another path:
- Generative Agents (study/generative_agents.md): memory stream with retrieval by recency, importance and relevance — the classic memory RAG.
- Reachy: no RAG; keeps up to 60 short facts and puts them all straight in the prompt.
- DAM-LLM (study/dam_llm_affective_memory.md): affective memory about the user.

Where Anygoshi sits: the minority side with GenEM and Pepper, because it generates motion as code. Its library grows during a conversation (a named animation comes back by name), but it does not persist: the worker re-seeds the library from the prompt examples on every reset. GenEM sits between generating everything and a fixed library: behaviors that worked are saved and return to the prompt as skills.
