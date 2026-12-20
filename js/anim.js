/* Exercise animations — animated SVG stick figures (offline, no assets) */
const Anim = (() => {

  // Each exercise: points per frame, lines connecting named points, head point.
  // Frames play ping-pong (0 → n-1 → 0), so 2 frames = simple back-and-forth.
  const LIB = {
    pushup: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[152,56], neck:[140,62], hip:[85,81], knee:[57,90], foot:[30,100], elbow:[140,82], hand:[140,102] },
        { head:[152,88], neck:[140,92], hip:[85,96], knee:[57,98], foot:[30,100], elbow:[121,97], hand:[140,102] }
      ]
    },
    kneepushup: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[142,60], neck:[130,66], hip:[95,82], knee:[66,98], foot:[46,84], elbow:[130,86], hand:[130,102] },
        { head:[142,88], neck:[130,92], hip:[95,96], knee:[66,100], foot:[46,88], elbow:[112,96], hand:[130,102] }
      ]
    },
    armcircles: {
      lines: [['neck','hip'],['hip','lKnee'],['lKnee','lFoot'],['hip','rKnee'],['rKnee','rFoot'],
              ['neck','lElbow'],['lElbow','lHand'],['neck','rElbow'],['rElbow','rHand']],
      frames: [
        { head:[100,18], neck:[100,32], hip:[100,64], lKnee:[96,84], lFoot:[95,102], rKnee:[104,84], rFoot:[105,102],
          lElbow:[84,12], lHand:[72,-6], rElbow:[116,12], rHand:[128,-6] },
        { head:[100,18], neck:[100,32], hip:[100,64], lKnee:[96,84], lFoot:[95,102], rKnee:[104,84], rFoot:[105,102],
          lElbow:[80,32], lHand:[62,32], rElbow:[120,32], rHand:[138,32] },
        { head:[100,18], neck:[100,32], hip:[100,64], lKnee:[96,84], lFoot:[95,102], rKnee:[104,84], rFoot:[105,102],
          lElbow:[84,52], lHand:[72,70], rElbow:[116,52], rHand:[128,70] }
      ]
    },
    bend: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[95,18], neck:[95,30], hip:[95,56], knee:[97,80], foot:[95,102], elbow:[96,44], hand:[97,60] },
        { head:[126,78], neck:[115,70], hip:[90,56], knee:[93,80], foot:[93,102], elbow:[118,86], hand:[120,101] }
      ]
    },
    sidebend: {
      lines: [['neck','hip'],['hip','lKnee'],['lKnee','lFoot'],['hip','rKnee'],['rKnee','rFoot'],
              ['neck','lElbow'],['lElbow','lHand'],['neck','rElbow'],['rElbow','rHand']],
      frames: [
        { head:[76,30], neck:[86,38], hip:[100,64], lKnee:[96,84], lFoot:[95,102], rKnee:[104,84], rFoot:[105,102],
          lElbow:[78,24], lHand:[68,12], rElbow:[86,22], rHand:[76,10] },
        { head:[100,18], neck:[100,32], hip:[100,64], lKnee:[96,84], lFoot:[95,102], rKnee:[104,84], rFoot:[105,102],
          lElbow:[94,16], lHand:[98,4], rElbow:[106,16], rHand:[102,4] },
        { head:[124,30], neck:[114,38], hip:[100,64], lKnee:[96,84], lFoot:[95,102], rKnee:[104,84], rFoot:[105,102],
          lElbow:[114,22], lHand:[124,10], rElbow:[122,24], rHand:[132,12] }
      ]
    },
    plank: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[150,60], neck:[138,68], hip:[85,84], knee:[57,92], foot:[30,100], elbow:[138,100], hand:[158,100] },
        { head:[150,62], neck:[138,70], hip:[85,87], knee:[57,94], foot:[30,100], elbow:[138,100], hand:[158,100] }
      ]
    },
    sideplank: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[150,60], neck:[138,68], hip:[85,76], knee:[57,88], foot:[30,100], elbow:[138,100], hand:[158,100] },
        { head:[150,66], neck:[138,74], hip:[85,96], knee:[57,98], foot:[30,100], elbow:[138,100], hand:[158,100] }
      ]
    },
    squat: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[95,18], neck:[95,30], hip:[95,56], knee:[98,80], foot:[95,102], elbow:[105,40], hand:[118,34] },
        { head:[108,42], neck:[102,54], hip:[84,80], knee:[112,82], foot:[96,102], elbow:[118,60], hand:[134,54] }
      ]
    },
    jumpsquat: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[95,6], neck:[95,18], hip:[95,44], knee:[97,66], foot:[95,86], elbow:[98,8], hand:[100,-2] },
        { head:[108,42], neck:[102,54], hip:[84,80], knee:[112,82], foot:[96,102], elbow:[118,60], hand:[134,54] }
      ]
    },
    lunge: {
      lines: [['neck','hip'],['hip','kneeA'],['kneeA','footA'],['hip','kneeB'],['kneeB','footB'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[100,18], neck:[100,30], hip:[100,56], kneeA:[108,80], footA:[112,102], kneeB:[92,80], footB:[88,102], elbow:[104,42], hand:[108,54] },
        { head:[100,40], neck:[100,52], hip:[100,78], kneeA:[126,78], footA:[126,102], kneeB:[80,98], footB:[58,102], elbow:[104,64], hand:[108,76] }
      ]
    },
    situp: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[36,98], neck:[48,98], hip:[92,98], knee:[122,70], foot:[142,98], elbow:[40,88], hand:[38,96] },
        { head:[84,40], neck:[84,54], hip:[92,98], knee:[122,70], foot:[142,98], elbow:[98,52], hand:[86,44] }
      ]
    },
    legraise: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[28,98], neck:[40,98], hip:[88,98], knee:[120,96], foot:[152,92], elbow:[60,100], hand:[80,100] },
        { head:[28,98], neck:[40,98], hip:[88,98], knee:[88,66], foot:[88,34], elbow:[60,100], hand:[80,100] }
      ]
    },
    bridge: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[28,98], neck:[40,98], hip:[88,98], knee:[116,68], foot:[132,98], elbow:[60,100], hand:[80,100] },
        { head:[28,98], neck:[40,98], hip:[90,68], knee:[118,66], foot:[132,98], elbow:[60,100], hand:[80,100] }
      ]
    },
    superman: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[124,98], neck:[112,98], hip:[70,98], knee:[50,98], foot:[30,98], elbow:[132,98], hand:[152,98] },
        { head:[124,86], neck:[112,92], hip:[70,98], knee:[50,92], foot:[30,84], elbow:[132,86], hand:[152,80] }
      ]
    },
    mountain: {
      lines: [['neck','hip'],['hip','kneeA'],['kneeA','footA'],['hip','kneeB'],['kneeB','footB'],['neck','hand']],
      frames: [
        { head:[152,56], neck:[140,62], hip:[85,81], kneeA:[116,76], footA:[104,96], kneeB:[57,90], footB:[30,100], hand:[140,102] },
        { head:[152,56], neck:[140,62], hip:[85,81], kneeA:[57,90], footA:[30,100], kneeB:[116,76], footB:[104,96], hand:[140,102] }
      ]
    },
    burpee: {
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[95,8], neck:[95,20], hip:[95,46], knee:[96,68], foot:[95,88], elbow:[98,8], hand:[100,-2] },
        { head:[126,56], neck:[116,66], hip:[88,78], knee:[112,84], foot:[96,102], elbow:[130,84], hand:[138,102] },
        { head:[152,56], neck:[140,62], hip:[85,81], knee:[57,90], foot:[30,100], elbow:[140,82], hand:[140,102] }
      ]
    },
    jack: {
      lines: [['neck','hip'],['hip','lKnee'],['lKnee','lFoot'],['hip','rKnee'],['rKnee','rFoot'],
              ['neck','lElbow'],['lElbow','lHand'],['neck','rElbow'],['rElbow','rHand']],
      frames: [
        { head:[100,18], neck:[100,32], hip:[100,64], lKnee:[96,84], lFoot:[95,102], rKnee:[104,84], rFoot:[105,102],
          lElbow:[90,48], lHand:[88,62], rElbow:[110,48], rHand:[112,62] },
        { head:[100,14], neck:[100,28], hip:[100,60], lKnee:[84,80], lFoot:[70,98], rKnee:[116,80], rFoot:[130,98],
          lElbow:[82,20], lHand:[70,6], rElbow:[118,20], rHand:[130,6] }
      ]
    },
    highknees: {
      lines: [['neck','hip'],['hip','kneeA'],['kneeA','footA'],['hip','kneeB'],['kneeB','footB'],
              ['neck','elbowA'],['elbowA','handA'],['neck','elbowB'],['elbowB','handB']],
      frames: [
        { head:[100,18], neck:[100,30], hip:[100,58], kneeA:[122,56], footA:[112,78], kneeB:[100,82], footB:[98,102],
          elbowA:[86,44], handA:[80,56], elbowB:[114,42], handB:[122,30] },
        { head:[100,18], neck:[100,30], hip:[100,58], kneeA:[100,82], footA:[98,102], kneeB:[122,56], footB:[112,78],
          elbowA:[114,42], handA:[122,30], elbowB:[86,44], handB:[80,56] }
      ]
    },
    pullup: {
      bar: true,
      lines: [['neck','lElbow'],['lElbow','lHand'],['neck','rElbow'],['rElbow','rHand'],['neck','hip'],['hip','knee'],['knee','foot']],
      frames: [
        { head:[100,42], neck:[100,54], hip:[100,92], knee:[98,104], foot:[98,116], lElbow:[93,36], lHand:[88,16], rElbow:[107,36], rHand:[112,16] },
        { head:[100,10], neck:[100,24], hip:[100,62], knee:[98,76], foot:[98,90], lElbow:[80,36], lHand:[88,16], rElbow:[120,36], rHand:[112,16] }
      ]
    },
    dips: {
      extra: '<line x1="122" y1="70" x2="150" y2="70"/><line x1="150" y1="70" x2="150" y2="105"/>',
      lines: [['neck','hip'],['hip','knee'],['knee','foot'],['neck','elbow'],['elbow','hand']],
      frames: [
        { head:[122,22], neck:[120,34], hip:[112,64], knee:[122,84], foot:[106,100], elbow:[121,52], hand:[122,70] },
        { head:[122,40], neck:[120,52], hip:[112,80], knee:[124,96], foot:[108,104], elbow:[102,62], hand:[122,70] }
      ]
    }
  };

  // Match a free-text (Polish/English) exercise name to an animation id.
  // Name-based only: the model's own picks proved unreliable.
  const RULES = [
    [/burpee/, 'burpee'],
    [/pompk\w*.*kolan|kolan.*pompk|knee.*push/, 'kneepushup'],
    [/pompk|push.?up/, 'pushup'],
    [/sklon\w* (boczn|w bok)|side bend/, 'sidebend'],
    [/sklon|toe touch|forward bend/, 'bend'],
    [/krazen\w* (ramion|ramie|rak)|arm circle|wymach\w* ram/, 'armcircles'],
    [/podciag|pull.?up|chin.?up/, 'pullup'],
    [/\bdip|poreczy/, 'dips'],
    [/wykrok|lunge/, 'lunge'],
    [/(przysiad|squat).*(wyskok|skok|jump)|jump.*squat/, 'jumpsquat'],
    [/przysiad|squat/, 'squat'],
    [/brzuszk|crunch|sit.?up|spinan/, 'situp'],
    [/(boczn|side).*(desk|plank)|(desk|plank).*(boczn|side)/, 'sideplank'],
    [/desk|plank/, 'plank'],
    [/wspiec|mountain|alpinist/, 'mountain'],
    [/pajac|jumping jack/, 'jack'],
    [/wysok\w* kolan|high knee|bieg w miejscu|trucht/, 'highknees'],
    [/mostek|glute|unoszenie bioder/, 'bridge'],
    [/superman|grzbiet/, 'superman'],
    [/unoszenie nog|leg raise|nozyc/, 'legraise']
  ];

  const IDS = Object.keys(LIB);

  function norm(s) {
    return String(s ?? '').toLowerCase().replace(/ł/g, 'l')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function resolve(ex) {
    const n = norm(ex?.name);
    for (const [re, id] of RULES) if (re.test(n)) return id;
    return null;
  }

  function pingPong(n) {
    const seq = [];
    for (let i = 0; i < n; i++) seq.push(i);
    for (let i = n - 2; i >= 0; i--) seq.push(i);
    return seq;
  }

  function svg(id, { size = 120 } = {}) {
    const a = LIB[id];
    if (!a) return '';
    const seq = pingPong(a.frames.length);
    const n = seq.length;
    const dur = ((n - 1) * 0.6).toFixed(2) + 's';
    const keyTimes = seq.map((_, i) => (i / (n - 1)).toFixed(3)).join(';');
    const keySplines = Array(n - 1).fill('0.4 0 0.6 1').join(';');

    const anim = (attr, vals) =>
      `<animate attributeName="${attr}" values="${vals.join(';')}" keyTimes="${keyTimes}" ` +
      `calcMode="spline" keySplines="${keySplines}" dur="${dur}" repeatCount="indefinite"/>`;

    const f0 = a.frames[0];
    const val = (pt, k) => seq.map(i => a.frames[i][pt][k]);

    const lines = a.lines.map(([p, q]) =>
      `<line x1="${f0[p][0]}" y1="${f0[p][1]}" x2="${f0[q][0]}" y2="${f0[q][1]}">` +
      anim('x1', val(p, 0)) + anim('y1', val(p, 1)) +
      anim('x2', val(q, 0)) + anim('y2', val(q, 1)) + '</line>'
    ).join('');

    const head =
      `<circle class="head" cx="${f0.head[0]}" cy="${f0.head[1]}" r="8">` +
      anim('cx', val('head', 0)) + anim('cy', val('head', 1)) + '</circle>';

    const ground = a.bar
      ? '<line class="bar" x1="60" y1="16" x2="140" y2="16"/>'
      : '<line class="ground" x1="10" y1="105" x2="190" y2="105"/>';

    return `<svg class="anim-svg" viewBox="0 -14 200 134" width="${size}" height="${size * 0.67}" ` +
      `role="img" aria-label="Animacja ćwiczenia" xmlns="http://www.w3.org/2000/svg">` +
      `${ground}<g class="extra">${a.extra ?? ''}</g>` +
      `<g class="fig" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">` +
      `${lines}${head}</g></svg>`;
  }

  /** HTML for an exercise object ({name, anim?}); '' if no animation known. */
  function html(ex, opts) {
    const id = resolve(ex);
    return id ? svg(id, opts) : '';
  }

  return { html, svg, resolve, ids: IDS };
})();
