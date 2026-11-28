# Demo videos

Animated demo videos of the app, made from screenshots instead of a screen recording. A
storyboard says what to show; the toolkit logs in as the demo user, captures each step, animates
it (camera moves, spotlights, a cursor that clicks, captions, title and end cards) and renders a
1920×1080, 30 fps H.264 MP4.

Two skills use this toolkit:

- `demo-feature` (`.claude/skills/demo-feature/`): one feature, slower pace
- `demo-overview`: the whole app, faster pace, built from the `hero` steps of feature demos (not written yet)

## Requirements

- The app running (default `http://localhost:2000`, change with `DEMO_BASE_URL`)
- The backend seeded with the **demo** profile, which owns `demo@example.com` and only made-up data.
  In the backend repo: `docker compose exec web python scripts/seed_db.py --profile demo --reset`
  (`--reset` replaces that user's data only)
- `DEMO_USER_PASSWORD` set for the capture command. Pass it on the command only; never write it to a file
- macOS with Google Chrome and the Xcode command line tools (`swiftc`). The MP4 is encoded with
  AVFoundation, so ffmpeg isn't needed

## Commands

```bash
DEMO_USER_PASSWORD=… node scripts/demo-video/demo.js capture scripts/demo-video/storyboards/<id>.json
node scripts/demo-video/demo.js plan    scripts/demo-video/storyboards/<id>.json
node scripts/demo-video/demo.js stills  scripts/demo-video/storyboards/<id>.json [t1,t2,…]
node scripts/demo-video/demo.js render  scripts/demo-video/storyboards/<id>.json
```

| Command   | What it does                                                                                 | Output in `out/<id>/`    |
| --------- | -------------------------------------------------------------------------------------------- | ------------------------ |
| `capture` | Logs in, then for each step: screenshot + the boxes of every element the animation points at | `shots/`, `capture.json` |
| `plan`    | Prints the timeline: when each step starts, clicks and ends                                  | –                        |
| `stills`  | Renders key moments as PNGs (mid-step, each click, title, end card), or the times you pass   | `stills/`                |
| `render`  | Renders every frame, encodes the MP4, then decodes frames back out of the MP4 to check it    | `<id>.mp4`, `check/`     |

`out/` is gitignored. Re-run `capture` whenever the storyboard's steps or the app's screens change;
`plan`, `stills` and `render` only re-animate the last capture.

## Storyboard

`storyboards/<id>.json`:

```jsonc
{
  "id": "cashflow-views", // file names and out/ folder
  "title": "Cashflow Views", // title card, end card, window title
  "tagline": "See your spending from every angle", // under the title
  "outro": "Your groups. Your tags. Your way.", // end card line
  "pace": "feature", // "feature" or "overview"
  "start": "/cashflow/expenses", // first page after login
  "hide": [], // extra selectors to hide (small fixed widgets are hidden already)
  "timing": {}, // optional overrides of the pace preset, e.g. { "spotHold": 3 }
  "steps": [
    {
      "id": "views", // unique, kebab-case
      "caption": { "label": "Views", "title": "Group expenses your way", "sub": "…" },
      "focus": "selector", // the camera zooms to fit this element; omit for the whole page
      "spotlight": ["selector", "…"], // highlighted one after the other, the rest of the page dims
      "callout": { "target": "selector", "text": "Groups inside groups" }, // a label pointing at the element's text
      "reveal": "selector", // the element appears top to bottom when the step starts
      "click": "selector", // the cursor glides there and clicks; the next step shows the result
      "before": [{ "click": "…" }], // setup not shown in the video: goto, click, hover, press, wait
      "after": [{ "click": "…" }], // cleanup after the step, e.g. Cancel an editor
      "hero": true, // the moment the overview video borrows from this feature
    },
  ],
}
```

- **Selectors** are Playwright selector strings, and the first visible match is used. Prefer
  what the app already exposes: `role=tab[name="Monthly budget"]`, `role=button[name=/^Home/]`,
  `[aria-label="…"]`, `[data-ui="…"]`, `[data-testid="…"]`. Chain with `>>`, pick with `>> nth=1`.
- A step is one screenshot. A step without a `caption` keeps the previous caption on screen;
  use it for in-between clicks (like going back to a tab before opening its editor).
- Every step's elements must be inside the 1440×900 page. Capture warns when one isn't.
- **Read-only.** Never click anything that saves, deletes or sends. When a step opens an
  editor or dialog, close it in `after`.

## Pace

Timing comes from a preset, not hand-set timestamps. Captions stay up long enough to read
(`readBase` + words ÷ `wordsPerSec`), spotlights stretch to fill that time, and the cursor
travels and clicks after that.

|                 | `feature`              | `overview`                |
| --------------- | ---------------------- | ------------------------- |
| Purpose         | one feature, explained | the whole app at a glance |
| Typical length  | 45–90 s                | 60–90 s                   |
| Caption reading | 1.2 s + 3 words/s      | 0.5 s + 4 words/s         |
| Spotlight hold  | 2.2 s                  | 1.1 s                     |
| Camera move     | 1.1 s                  | 0.7 s                     |
| Cursor travel   | 1.0 s                  | 0.6 s                     |
| Max zoom        | 1.6×                   | 1.45×                     |

All values are in `PACES` at the top of `stage/engine.js`.

## Style

- Brand: `#c44b4a` (soft `#ef8a88`), Outfit font, the app's own colours. Dark wine background.
- Captions: lower left (they move to the right when they'd cover what's highlighted).
  `label` is one or two words; `title` is at most 6 words; `sub` is at most 12 words.
  Plain words that say what the viewer sees and why it matters, not marketing.
- One idea per step. 3–6 captioned steps for a feature.
- Only the demo account. Never real data.

## Checking a video

1. `capture`, then look at every file in `shots/`: right screen, loaded, nothing broken.
2. `plan`: the length fits the pace.
3. `stills`, then look at them: zoom frames the right area, spotlights land on their targets,
   captions don't cover them, the callout points at its words.
4. `render`, then look at the frames in `check/` (decoded from the MP4 itself).

Nobody can watch the MP4 from here, so the person who asked reviews the pacing.
