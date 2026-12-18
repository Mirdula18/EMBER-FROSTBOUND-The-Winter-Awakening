# 16 — Stretch: AI Companion Dialogue (Amazon Bedrock)

> **Only start this after feature freeze if every Must and Should is green.** A working game with persistent progress beats a flaky AI feature.

## 1. What it does
On the dashboard, the equipped companion has a "Ask Snowfox" button. The player picks one of 3 preset prompts (no free text in MVP — avoids moderation work):
- "What should I do next?"
- "Tell me about this place."
- "How are you feeling?"

The companion answers in 1–2 short in-character sentences based on the player's **game state only**.

Example:
> **You:** What should I do next?
> **Snowfox:** "The old cabin is still covered in ice. You have enough timber to repair its doorway — once it's warm, we can prepare for the next trail."

## 2. Constraints (hard rules)
- Model input = **game state only**: region, inventory counts, structure stages, discovered creatures, `nextGoal`, bond tier. **Never** activity notes, durations, distances, email, or display name.
- Model **cannot change state**. It only returns text. Any action the player then takes goes through normal endpoints.
- Max output ~60 tokens. Temperature ~0.7.
- Timeout 4 s → deterministic fallback line.
- Rate limit: 10 companion messages per player per UTC day (`DAILY#` counter).
- Copy rules from `02-GAME-DESIGN §12` included in the system prompt (no health advice, no guilt).

## 3. API
`POST /companion/chat`
```json
{ "prompt": "next" }        // "next" | "place" | "feeling"
```
`200`
```json
{ "creatureId": "snowfox", "line": "The old cabin is still covered in ice…", "source": "ai" }   // or "fallback"
```

## 4. Implementation sketch
- Add to SAM: route + IAM permission `bedrock:InvokeModel` scoped to the chosen model ARN. Enable model access in the Bedrock console for your region first (check which models are available there).
- Use the Bedrock Runtime **Converse API** via `boto3.client("bedrock-runtime").converse(...)`.
- System prompt (sketch):
```
You are {name}, a {personality} winter creature companion in the cozy game EMBER: Frostbound.
Reply in 1-2 short sentences, in character, warm and encouraging.
Only reference the GAME STATE provided. Never give health, fitness, or medical advice.
Never mention missed days, streaks, or being behind. Never invent rewards or numbers not in the state.
```
- User message: compact JSON of the allowed state + the prompt type.

## 5. Deterministic fallback
A small table in `game_config.py` keyed by `(prompt, situation)`:
| Prompt | Situation | Line |
|---|---|---|
| next | no activity | "The trail is buried in snow. Any little adventure out there will help me find the path." |
| next | cabin affordable | "We have enough timber for the cabin door! Shall we warm it up?" |
| place | frostwood | "Frostwood hums under the snow. I can hear the crystals singing in the ice caves." |
| feeling | any | "Warm paws, happy heart. Thanks for coming back, Guardian." |

The fallback must make the feature look intentional even if Bedrock is never wired up — you can ship the fallback alone as a Should-have.

## 6. Demo note
If shown, label it "AI companion (experimental)". Mention the fallback and that the model never changes game state.
