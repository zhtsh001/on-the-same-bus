# 同车 · On the Same Bus

A short, text-only game about how two strangers interpret each other—and how those interpretations shape what happens between them.

**[Play in English](https://along-the-way-jam-1023.viceshepherd.chatgpt.site/en.html) · [中文试玩](https://along-the-way-jam-1023.viceshepherd.chatgpt.site/) · [中文说明](README.zh-CN.md)**

## Why I made this

He stands up. You think this must be his stop, so you pick up your bag and stand to let him through. He sees you holding your bag and figures you’re getting off. The doors open and close. Both seats are empty.

**How much of the world I experience do I help bring about by acting on what I expect to find?**

I can see a stranger move, but I know very little about his circumstances. He might be getting up for me. His leg might just be numb. I still have to decide whether to move. My guess becomes a gesture. That gesture becomes evidence for his next guess about me.

I worry about how easily we lose empathy for one another. I wanted to see how small a decision could carry that question. A bag pulled closer, a foot moved aside, a receipt held a second too long. Two strangers can shape an experience together without saying a word.

What I hope you take away is a small impulse. **“There was another way to read that. I want to look again.”**

## A second look · 0.5

- Ride four stops from West Street to Willow Bridge. Up to nine scenes unfold. The stranger starts with a destination and a concern of his own.
- At six moments, decide what you think is happening before you act. Once per ride, take a closer look. A cuff, a heel or a draft might change your mind.
- The stranger sees you stand with your bag. Your private reason for standing stays with you. Where each of you stands, where the receipt lands and what he remembers can change what happens next.
- The ride ends when both of you acknowledge a gesture or one of you leaves. Neither outcome earns a score.
- Read both accounts, then revisit an earlier moment. Repeat the same gesture and the previous response plays back, even if you changed your mind. Try a different gesture to explore another outcome. Export the ride as JSON before refreshing.

**The public demo starts in offline mode.** Choose **Try online** to request a Gemini response. Each new online turn uses one structured request for three interpretations, three predictions, a selection from each set and an action from a legal menu. The game controls events, visible action text and endings. The review shows the character’s recorded judgments.

## Run locally

Requires Python 3.9 or newer. The local server uses only the Python standard library.

```sh
cd prototype
python3 server.py
```

Enter your own Gemini API credential at the hidden prompt, then open:

- Chinese: <http://127.0.0.1:8766/>
- English: <http://127.0.0.1:8766/en.html>

`GEMINI_API_KEY` can also be supplied through your environment; `GAME_GEMINI_MODEL` optionally overrides the default `gemini-2.5-flash`. The example environment file documents variable names only; the server does not automatically load `.env` files.

For offline play, open `prototype/dist/index.html` or serve `prototype/dist` with a static server. Offline decisions are rules-based and are labeled as such. Model failures during a connected session pause the turn instead of silently replacing it with an offline result.

## Development

Use Python and a current Node.js release for the checks. No npm packages are required.

```sh
python3 prototype/build_languages.py
node prototype/test.cjs
node prototype/test_languages.cjs
python3 prototype/scripts/build_hosted.py
node prototype/test_hosted.cjs
```

The language builder derives the English files from the shared Chinese source and translation dictionaries. Keep generated files in sync after changing text or rules.

| Path | Purpose |
|---|---|
| `prototype/dist/game.js` | World state, choices, legal actions, validation, records |
| `prototype/dist/offline.js` | Bilingual offline decisions and memories |
| `prototype/dist/app.js` | Player flow, model requests, endings, review and export |
| `prototype/server.py` | Local Gemini gateway, prompt, response schema |
| `prototype/worker/gateway.js` | Hosted Worker gateway |
| `prototype/scripts/build_hosted.py` | Embed static assets and backend into a deployable Worker |
| `prototype/i18n/` | English translation dictionaries |
| [Design notes](docs/DESIGN.zh-CN.md) | Current design in Chinese |
| [Full pipeline report](docs/PIPELINE.zh-CN.md) | Implementation workflow, data flow, and gaps |

Hosted builds are optional. They need your own hosting configuration and server-side `GEMINI_API_KEY` secret. The original deployment identity, credentials, and generated hosting bundle are not included in this repository. Publishing changes is separate from local edits.

## Prototype boundaries

This Game Jam prototype has three starting situations and a limited set of actions. Model responses can be inconsistent. A character’s interpretation is one possible reading of a moment.

The current ride lives in browser memory and resets on refresh. The review and export include the stranger’s starting circumstances. There is no cross-session training. Online play sends character context and observable actions to Gemini, subject to account quotas and billing. Hosted rate limiting is best-effort. Keep API credentials out of source control.

## Authorship and development

**Tristan Zhang** created the game concept and directed the design. Implementation and documentation were developed with AI assistance.
