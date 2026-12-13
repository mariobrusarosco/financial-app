// Demo video engine. Reads window.__DEMO__ = { storyboard, capture, base }, works out the whole
// timeline from the storyboard, the captured element boxes and a pace preset, then draws any
// moment of it with window.render(seconds). Frames are pure functions of time, so rendering
// frame by frame gives exact, repeatable motion.
function main() {
  // ---------- pace presets (seconds) ----------
  const PACES = {
    // One feature, explained: the camera rests and every caption can be read twice
    feature: {
      intro: 3.2,
      frameIn: 1.2,
      settle: 0.5,
      cam: 1.1,
      xfade: 0.45,
      spotHold: 2.2,
      spotGap: 0.25,
      readBase: 1.2,
      wordsPerSec: 3,
      travel: 1.0,
      preClick: 0.35,
      postClick: 0.35,
      reveal: 1.2,
      calloutHold: 2.8,
      minStep: 1.4,
      maxZoom: 1.6,
      outro: 3.0,
    },
    // The whole app at a glance: short holds, quick cuts, captions with a title only
    overview: {
      intro: 2.4,
      frameIn: 0.9,
      settle: 0.3,
      cam: 0.7,
      xfade: 0.3,
      spotHold: 1.1,
      spotGap: 0.1,
      readBase: 0.5,
      wordsPerSec: 4,
      travel: 0.6,
      preClick: 0.2,
      postClick: 0.2,
      reveal: 0.7,
      calloutHold: 1.4,
      minStep: 0.9,
      maxZoom: 1.45,
      outro: 2.2,
    },
  };

  const { storyboard: SB, capture: CAP, base } = window.__DEMO__;
  const P = { ...PACES[SB.pace ?? 'feature'], ...(SB.timing ?? {}) };
  const BRAND = {
    name: 'Better Call Buffet',
    initial: 'B',
    color: '#c44b4a',
    soft: '#ef8a88',
    ...(SB.brand ?? {}),
  };

  // ---------- geometry ----------
  // Page coordinates (the captured viewport) map onto a browser window centred on the stage
  const VW = CAP.viewport.width;
  const VH = CAP.viewport.height;
  const FRAME_W = 1497.6;
  const S = FRAME_W / VW;
  const CHROME = 44;
  const FRAME_H = VH * S + CHROME;
  const FRAME_X = (1920 - FRAME_W) / 2;
  const FRAME_Y = (1080 - FRAME_H) / 2;
  const TOP = -CHROME / S; // the window's top edge, in page coordinates
  const CAPTION_RECT = { left: [96, 816, 846, 996], right: [1104, 1824, 846, 996] };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const pad = (b, p) => ({ x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p });
  const clipToPage = b => {
    const x = clamp(b.x, 0, VW);
    const y = clamp(b.y, 0, VH);
    return { x, y, w: clamp(b.x + b.w, 0, VW) - x, h: clamp(b.y + b.h, 0, VH) - y };
  };
  const union = (a, b) => {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  };

  // Keeps the window's edges off screen when it is larger than the stage, centres it otherwise
  const clampCam = ({ cx, cy, z }) => {
    const halfW = 960 / (z * S);
    const halfH = 540 / (z * S);
    return {
      cx: FRAME_W * z <= 1920 ? VW / 2 : clamp(cx, halfW, VW - halfW),
      cy: FRAME_H * z <= 1080 ? (TOP + VH) / 2 : clamp(cy, TOP + halfH, VH - halfH),
      z,
    };
  };
  const FULL = clampCam({ cx: VW / 2, cy: (TOP + VH) / 2, z: 1 });
  const fitCam = box => {
    const b = clipToPage(box);
    const z = clamp(Math.min((1920 * 0.8) / (b.w * S), (1080 * 0.74) / (b.h * S)), 1, P.maxZoom);
    return clampCam({ cx: b.x + b.w / 2, cy: b.y + b.h / 2, z });
  };
  const isVisible = (cam, [x, y], margin) =>
    Math.abs(x - cam.cx) <= 960 / (cam.z * S) - margin &&
    Math.abs(y - cam.cy) <= 540 / (cam.z * S) - margin;
  const toStage = (cam, b) => ({
    x: 960 + cam.z * S * (b.x - cam.cx),
    y: 540 + cam.z * S * (b.y - cam.cy),
    w: b.w * S * cam.z,
    h: b.h * S * cam.z,
  });
  const overlaps = (r, [x0, x1, y0, y1]) =>
    r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0;
  const camArr = c => [c.cx, c.cy, c.z];
  const words = caption => `${caption.title ?? ''} ${caption.sub ?? ''}`.trim().split(/\s+/).length;
  const clickPoint = b => [b.x + Math.min(b.w / 2, 70), b.y + b.h / 2];

  // ---------- timeline ----------
  function buildTimeline() {
    const tl = {
      camKeys: [[0, camArr(FULL)]],
      shots: [],
      spots: [],
      cursorKeys: [],
      cursorWindow: null,
      clicks: [],
      captions: [],
      wipes: [],
      callouts: [],
      steps: [],
    };
    if (CAP.steps.length !== SB.steps.length || CAP.steps.some((s, i) => s.id !== SB.steps[i].id)) {
      throw new Error('capture.json does not match the storyboard steps; run capture again');
    }

    tl.frameIn = [P.intro - 0.25, P.intro - 0.25 + P.frameIn];
    let t = tl.frameIn[1] + P.settle;
    let cam = FULL;
    let cursorAt = null;
    let xfadeStart = tl.frameIn[0];
    let captionNumber = 0;

    SB.steps.forEach((step, i) => {
      const boxes = CAP.steps[i].boxes;
      const isLast = i === SB.steps.length - 1;
      const start = t;
      tl.shots.push({
        src: base + CAP.steps[i].shot,
        a: i === 0 ? -1 : xfadeStart,
        b: i === 0 ? 0 : xfadeStart + P.xfade,
      });

      const target = boxes.focus ? fitCam(boxes.focus) : FULL;
      tl.camKeys.push([start, camArr(cam)], [start + P.cam, camArr(target)]);
      cam = target;
      let cursorTime = start + P.cam * 0.7;

      if (boxes.reveal) {
        // Fades in with the screenshot, then slides down to uncover the element
        tl.wipes.push({
          fade: [xfadeStart, xfadeStart + (i === 0 ? P.frameIn : P.xfade)],
          a: start,
          b: start + P.reveal,
          box: boxes.reveal,
          bg: CAP.steps[i].revealBg ?? '#fff',
        });
        cursorTime = Math.max(cursorTime, start + P.reveal);
      }
      // Highlights stretch to fill the caption's reading time, so the screen never sits idle
      const read = step.caption ? P.readBase + words(step.caption) / P.wordsPerSec : 0;
      const highlights = boxes.spotlight.length * P.spotHold + (boxes.callout ? P.calloutHold : 0);
      const stretch = highlights
        ? clamp(
            (start + read - cursorTime) /
              (highlights + (boxes.spotlight.length + (boxes.callout ? 1 : 0)) * P.spotGap),
            1,
            2.5
          )
        : 1;
      for (const box of boxes.spotlight) {
        tl.spots.push({ a: cursorTime, b: cursorTime + P.spotHold * stretch, box: pad(box, 8) });
        cursorTime += P.spotHold * stretch + P.spotGap;
      }
      if (boxes.callout) {
        tl.callouts.push({
          a: cursorTime,
          b: cursorTime + P.calloutHold * stretch,
          box: boxes.callout,
          text: step.callout.text,
        });
        cursorTime += P.calloutHold * stretch + P.spotGap;
      }

      if (step.caption) {
        const focusBoxes = [...boxes.spotlight, boxes.callout, boxes.click].filter(Boolean);
        const coversLeft = focusBoxes.some(b => overlaps(toStage(cam, b), CAPTION_RECT.left));
        tl.captions.push({
          a: start - 0.15,
          b: null,
          number: ++captionNumber,
          side: coversLeft ? 'right' : 'left',
          ...step.caption,
        });
      }
      const contentEnd = Math.max(cursorTime, start + read, start + P.minStep, start + P.cam);

      let clickTime = null;
      if (boxes.click && !isLast) {
        const point = clickPoint(boxes.click);
        if (!isVisible(cam, point, 60)) {
          // Pulls back just enough to show where the cursor is going
          const cover = fitCam(
            union(boxes.focus ? clipToPage(boxes.focus) : boxes.click, boxes.click)
          );
          tl.camKeys.push([contentEnd, camArr(cam)], [contentEnd + P.travel, camArr(cover)]);
          cam = cover;
        }
        const from = cursorAt ?? [point[0] - 160, point[1] + 200];
        if (!cursorAt) tl.cursorWindow = [contentEnd - 0.3, null];
        tl.cursorKeys.push([contentEnd, from], [contentEnd + P.travel, point]);
        clickTime = contentEnd + P.travel + P.preClick;
        tl.clicks.push({ t: clickTime, at: point });
        tl.spots.push({
          a: contentEnd + P.travel * 0.35,
          b: clickTime + P.postClick,
          box: pad(boxes.click, 6),
        });
        cursorAt = point;
        xfadeStart = clickTime + P.postClick;
        tl.lastClick = clickTime;
      } else {
        xfadeStart = contentEnd;
      }
      tl.steps.push({ id: step.id, start, click: clickTime, end: xfadeStart, hero: !!step.hero });
      t = xfadeStart + P.xfade;
    });

    // Outro: the window tilts away and the end card comes in
    const outroStart = xfadeStart;
    tl.camKeys.push([outroStart - 0.1, camArr(cam)], [outroStart + 0.9, camArr(FULL)]);
    tl.frameOut = [outroStart, outroStart + 0.9];
    tl.endCard = outroStart + 0.5;
    tl.duration = tl.endCard + P.outro + 0.5;
    if (tl.cursorWindow) tl.cursorWindow[1] = tl.lastClick + 0.8;
    tl.captions.forEach((caption, i) => {
      caption.b = i < tl.captions.length - 1 ? tl.captions[i + 1].a - 0.2 : outroStart;
    });
    return tl;
  }

  // ---------- animation helpers ----------
  const E = {
    io: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    out: t => 1 - Math.pow(1 - t, 3),
    outBack: t => 1 + 2.5 * Math.pow(t - 1, 3) + 1.5 * Math.pow(t - 1, 2),
    in: t => t * t * t,
  };
  const clamp01 = x => clamp(x, 0, 1);
  const ramp = (t, a, b, e = 'io') =>
    b <= a ? (t >= b ? 1 : 0) : E[e](clamp01((t - a) / (b - a)));
  const fadeWindow = (t, a, b, d) =>
    Math.min(ramp(t, a, a + d, 'out'), 1 - ramp(t, b - d, b, 'in'));
  function keyframes(t, keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, v0] = keys[i];
      const [t1, v1] = keys[i + 1];
      if (t <= t1) {
        const p = t1 <= t0 ? 1 : E.io((t - t0) / (t1 - t0));
        return Array.isArray(v0) ? v0.map((a, j) => a + (v1[j] - a) * p) : v0 + (v1 - v0) * p;
      }
    }
    return keys[keys.length - 1][1];
  }
  const $ = id => document.getElementById(id);
  const place = (el, b) => {
    el.style.left = `${b.x * S}px`;
    el.style.top = `${b.y * S}px`;
    el.style.width = `${b.w * S}px`;
    el.style.height = `${b.h * S}px`;
  };

  // ---------- scene setup ----------
  const TL = buildTimeline();
  document.documentElement.style.setProperty('--brand', BRAND.color);
  document.documentElement.style.setProperty('--brand-soft', BRAND.soft);
  Object.assign($('frame').style, {
    left: `${FRAME_X}px`,
    top: `${FRAME_Y}px`,
    width: `${FRAME_W}px`,
    height: `${FRAME_H}px`,
  });
  Object.assign($('screen').style, { width: `${FRAME_W}px`, height: `${VH * S}px` });
  $('urlText').textContent = SB.windowTitle ?? `${BRAND.name} · ${SB.title}`;
  $('tKicker').textContent = SB.kicker ?? BRAND.name;
  $('tBig').innerHTML = [...SB.title]
    .map(c => `<span>${c === ' ' ? '&nbsp;' : c.replace(/</g, '&lt;')}</span>`)
    .join('');
  $('tLead').textContent = SB.tagline ?? '';
  $('eLogo').textContent = BRAND.initial;
  $('eBig').textContent = SB.title;
  $('eLead').textContent = SB.outro ?? '';
  const letters = [...$('tBig').children];
  const shotEls = TL.shots.map(shot => {
    const img = document.createElement('img');
    img.src = shot.src;
    $('shots').appendChild(img);
    return img;
  });

  let shownCaption = null;
  function render(t) {
    $('blob1').style.transform =
      `translate(${180 + Math.sin(t * 0.35) * 80}px, ${60 + Math.cos(t * 0.3) * 50}px)`;
    $('blob2').style.transform =
      `translate(${1250 + Math.cos(t * 0.28) * 90}px, ${560 + Math.sin(t * 0.33) * 60}px)`;

    // Title card
    const kickerIn = ramp(t, 0.15, 0.7, 'out');
    $('tKicker').style.opacity = kickerIn;
    $('tKicker').style.transform = `translateY(${(1 - kickerIn) * 16}px)`;
    letters.forEach((el, i) => {
      const p = ramp(t, 0.3 + i * 0.045, 0.85 + i * 0.045, 'outBack');
      el.style.opacity = clamp01(p * 1.4);
      el.style.transform = `translateY(${(1 - p) * 60}px)`;
    });
    $('tRule').style.width = `${ramp(t, 0.8, 1.5, 'out') * 220}px`;
    const leadIn = ramp(t, 1.0, 1.6, 'out');
    $('tLead').style.opacity = leadIn;
    $('tLead').style.transform = `translateY(${(1 - leadIn) * 14}px)`;
    const titleOut = ramp(t, P.intro - 0.7, P.intro - 0.1, 'in');
    $('titleCard').style.opacity = 1 - titleOut;
    $('titleCard').style.transform =
      `translateY(${-titleOut * 60}px) scale(${1 + titleOut * 0.04})`;
    $('titleCard').style.filter = `blur(${titleOut * 10}px)`;

    // Window: tilts up into place, tilts away at the end
    const enter = ramp(t, TL.frameIn[0], TL.frameIn[1], 'out');
    const exit = ramp(t, TL.frameOut[0], TL.frameOut[1], 'in');
    $('frame').style.opacity = Math.min(clamp01(enter * 1.6), 1 - exit);
    $('frame').style.transform =
      `translateY(${(1 - enter) * 220 - exit * 40}px) rotateX(${(1 - enter) * 26 - exit * 10}deg) scale(${0.84 + 0.16 * enter - exit * 0.1})`;

    // Camera
    const [cx, cy, z] = keyframes(t, TL.camKeys);
    const px = FRAME_X + cx * S;
    const py = FRAME_Y + CHROME + cy * S;
    $('camera').style.transform = `translate(${960 - z * px}px, ${540 - z * py}px) scale(${z})`;

    // Screenshots, each fading in over the one before
    TL.shots.forEach((shot, i) => {
      shotEls[i].style.opacity = i === 0 ? 1 : ramp(t, shot.a, shot.b);
    });

    // Reveal wipe
    const wipe = TL.wipes.find(w => t >= w.fade[0] && t < w.b + 0.05);
    const wipeEl = $('wipe');
    wipeEl.style.display = wipe ? 'block' : 'none';
    if (wipe) {
      const top = keyframes(t, [
        [wipe.a, wipe.box.y - 30],
        [wipe.b, wipe.box.y + wipe.box.h + 70],
      ]);
      const bottom = wipe.box.y + wipe.box.h + 70;
      place(wipeEl, { x: wipe.box.x - 10, y: top - 60, w: wipe.box.w + 20, h: bottom - top + 60 });
      wipeEl.style.opacity = ramp(t, wipe.fade[0], wipe.fade[1]);
      wipeEl.style.background = `linear-gradient(to bottom, transparent 0px, ${wipe.bg} ${60 * S}px)`;
    }

    // Spotlight: one target at a time
    const spot = TL.spots.find(s => t >= s.a && t < s.b);
    $('spot').style.opacity = spot ? fadeWindow(t, spot.a, spot.b, 0.25) : 0;
    if (spot) place($('spot'), spot.box);

    // Callout pill pointing at an element
    const callout = TL.callouts.find(c => t >= c.a && t < c.b);
    const calloutEl = $('callout');
    const calloutIn = callout
      ? ramp(t, callout.a, callout.a + 0.5, 'outBack') * (1 - ramp(t, callout.b - 0.3, callout.b))
      : 0;
    calloutEl.style.opacity = clamp01(calloutIn * 1.3);
    if (callout) {
      $('calloutText').textContent = callout.text;
      calloutEl.style.left = `${(callout.box.x + callout.box.w + 10) * S}px`;
      calloutEl.style.top = `${(callout.box.y + callout.box.h / 2) * S - 34}px`;
      calloutEl.style.transform = `translateX(${(1 - calloutIn) * 30}px) scale(${(0.9 + 0.1 * calloutIn) / z})`;
    }

    // Cursor
    const cursorEl = $('cursor');
    if (TL.cursorWindow) {
      const [x, y] = keyframes(t, TL.cursorKeys);
      let press = 1;
      TL.clicks.forEach(c => {
        const d = Math.abs(t - c.t);
        if (d < 0.12) press = Math.min(press, 0.82 + d * 1.5);
      });
      cursorEl.style.opacity = fadeWindow(t, TL.cursorWindow[0], TL.cursorWindow[1], 0.3);
      cursorEl.style.left = `${x * S - 3}px`;
      cursorEl.style.top = `${y * S - 3}px`;
      cursorEl.style.transform = `scale(${(press * 1.15) / z})`;
    } else {
      cursorEl.style.opacity = 0;
    }
    const ripples = TL.clicks.filter(c => t >= c.t && t < c.t + 0.6).slice(-2);
    ['r1', 'r2'].forEach((id, i) => {
      const el = $(id);
      const click = ripples[i];
      if (!click) {
        el.style.opacity = 0;
        return;
      }
      const p = E.out((t - click.t) / 0.6);
      el.style.opacity = 1 - p;
      el.style.left = `${click.at[0] * S}px`;
      el.style.top = `${click.at[1] * S}px`;
      el.style.width = el.style.height = `${((14 + p * 70) / z) * 1.15}px`;
    });

    // Caption
    const caption = TL.captions.find(c => t >= c.a && t < c.b);
    if (caption && caption !== shownCaption) {
      $('capStep').textContent =
        `${String(caption.number).padStart(2, '0')} · ${caption.label ?? ''}`;
      $('capTitle').textContent = caption.title ?? '';
      $('capSub').textContent = caption.sub ?? '';
      $('capSub').style.display = caption.sub ? 'block' : 'none';
      const captionEl = $('caption');
      captionEl.style.left = caption.side === 'right' ? 'auto' : '96px';
      captionEl.style.right = caption.side === 'right' ? '96px' : 'auto';
      shownCaption = caption;
    }
    const captionIn = caption
      ? Math.min(
          ramp(t, caption.a, caption.a + 0.4, 'out'),
          1 - ramp(t, caption.b - 0.3, caption.b, 'in')
        )
      : 0;
    $('caption').style.opacity = captionIn;
    $('caption').style.transform = `translateY(${(1 - captionIn) * 24}px)`;

    // End card, then a fade to black
    const endIn = ramp(t, TL.endCard, TL.endCard + 0.7, 'out');
    $('endCard').style.opacity = endIn;
    $('eLogo').style.transform =
      `scale(${0.6 + 0.4 * ramp(t, TL.endCard, TL.endCard + 0.6, 'outBack')})`;
    $('eBig').style.transform =
      `translateY(${(1 - ramp(t, TL.endCard + 0.1, TL.endCard + 0.8, 'out')) * 40}px)`;
    $('eLead').style.opacity = ramp(t, TL.endCard + 0.5, TL.endCard + 1.1, 'out');
    document.body.style.opacity = 1 - ramp(t, TL.duration - 0.5, TL.duration, 'in');
  }

  window.render = render;
  window.demoReady = Promise.all([document.fonts.ready, ...shotEls.map(img => img.decode())]).then(
    () => {
      render(0);
      // A summary the CLI prints and uses to pick still frames
      return {
        duration: TL.duration,
        pace: SB.pace ?? 'feature',
        steps: TL.steps,
        captions: TL.captions.map(c => ({ a: c.a, b: c.b, title: c.title })),
        endCard: TL.endCard,
      };
    }
  );
}

try {
  main();
} catch (error) {
  // Surfaces storyboard/capture problems to the CLI instead of a blank page
  window.demoReady = Promise.reject(error);
}
