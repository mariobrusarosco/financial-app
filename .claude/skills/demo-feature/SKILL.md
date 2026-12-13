---
name: demo-feature
description: Make an animated demo video (MP4) of one feature of Better Call Buffet, at the slower feature pace, using the seeded demo account. Use when someone wants a demo, demo video, walkthrough clip or showcase of a specific feature or screen, e.g. "demo the investments page", "make a video of the new subscriptions calendar", "the invoices feature is ready, record a demo". Not for the whole-app overview video (that is demo-overview).
---

# Demo a feature

The toolkit is in `scripts/demo-video/`. Read its `README.md` first: it has the commands, the
storyboard format, the pace presets and the style rules. This skill is the process.

## 1. Check what you need

- The app answers at `http://localhost:2000` (or the `DEMO_BASE_URL` you were given).
- The demo account exists: `demo@example.com`, seeded by the backend's `demo` seed profile.
  If it is missing or its data looks wrong, ask the user before reseeding: `--reset` replaces
  that user's data.
- The demo password: use `DEMO_USER_PASSWORD` if it is set, otherwise ask the user for it. Pass it
  only as an environment variable on the `capture` command. Never write it to a file, a
  storyboard or a commit, and never repeat it back.

## 2. Understand the feature

Read the feature's code before planning the video: its screen, its components, what each part
means to the user and which business rule it shows. Note stable selectors while you read
(roles and names, `aria-label`, `data-ui`, `data-testid`). Then look at the real screen with the
demo data, so the story matches what is actually there.

## 3. Write the storyboard and get it approved

Write `scripts/demo-video/storyboards/<feature-id>.json` with `"pace": "feature"`:

- 3–6 captioned steps, one idea per step, in the order a new user would discover them.
- Each step: what to `focus` on, what to `spotlight`, and the `click` that leads to the next
  step. Use `callout` for the single most important detail, `reveal` for lists that appear.
- Mark one step `"hero": true`: the moment that sums the feature up. The overview video uses it.
- Read-only: never click save, delete, send or confirm. Close any editor or dialog in `after`.

Before capturing, show the user the storyboard as a short list (step: what is shown, caption
title and sub) and wait for their OK. Changing words now is cheap; re-rendering is not.

## 4. Capture and check

```bash
DEMO_USER_PASSWORD=… node scripts/demo-video/demo.js capture scripts/demo-video/storyboards/<id>.json
```

Look at every screenshot in `out/<id>/shots/`. A selector that fails names its step; fix it in
the storyboard rather than adding waits.

## 5. Plan and stills

```bash
node scripts/demo-video/demo.js plan scripts/demo-video/storyboards/<id>.json
node scripts/demo-video/demo.js stills scripts/demo-video/storyboards/<id>.json
```

The feature pace gives 45–90 s. Look at every still: the zoom frames the right area,
spotlights and the callout land on their targets, captions don't cover them, nothing looks
idle. Fix the storyboard (or `timing` overrides) and run `stills` again until they are right.

## 6. Render and deliver

Run `render` in the background (about a minute per 15 s of video):

```bash
node scripts/demo-video/demo.js render scripts/demo-video/storyboards/<id>.json
```

Look at the frames in `out/<id>/check/`, which are decoded from the MP4 itself. Then send the
MP4 to the user and give its full path. Say plainly that you checked frames, not playback, and
ask how the pacing feels.

Keep the storyboard (it belongs in the repo); `out/` is gitignored.
