// How much work one frame is, in a staged crowd. Needs `npx vite --port 5199` running, and Playwright.
// node tools/bench.cjs [steps, such as 0,2,5] [monsters] [width] [height]    OUT=folder/name saves a picture of each. TOUCH=1 as on a phone. TYPE=golem,hound for the crowd. ZOOM=0.5 to come closer.
// Without a graphics card the milliseconds mean nothing by themselves, but they compare one version with another.
const { chromium } = require('playwright');
const [steps = '0,2,5', count = '60', W = '683', H = '384'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H } });
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(m.text().slice(0, 1500)));
  await p.route('**/blank.html**', (r) => r.fulfill({ contentType: 'text/html', body: '<body style="margin:0"><canvas id=c style="width:100vw;height:100vh;position:absolute"></canvas><canvas id=o style="width:100vw;height:100vh;position:absolute"></canvas>' }));
  await p.goto('http://localhost:5199/blank.html');
  for (const q of steps.split(',')) {
    const got = await p.evaluate(async ({ q, count, touch, kind, zoom }) => {
      const { Renderer } = await import('/src/client/render.ts');
      const { createWorld } = await import('/src/rules/world.ts');
      const { step } = await import('/src/rules/step.ts');
      const { monsterStats } = await import('/src/rules/stats.ts');
      const t0 = performance.now();
      const R = (window.R ??= new Renderer(document.getElementById('c'), document.getElementById('o'), touch));
      R.pace.automatic = false;
      R.pace.step = +q;
      R.setQuality();
      R.reset();
      const w = createWorld(3, undefined, undefined, 'berserker');
      const h = w.heroes[0];
      Object.assign(h, { x: 1370, y: 1240, level: 12 });
      h.order = { type: 'idle', post: { x: h.x, y: h.y } };
      if (zoom) R.wide = R.wideGoal = zoom;
      step(w, [{ type: 'testWave', heroId: 1, wave: 2 }]);
      for (let i = 0; i < 90 && !w.monsters.length; i++) step(w, []);
      const pattern = w.monsters[0];
      w.spawning = [];
      w.nextWaveIn = 1e9;
      w.monsters = Array.from({ length: +count }, (_, i) => {
        const kinds = (kind || pattern.type).split(',');
        const m = { ...structuredClone(pattern), id: w.nextId++, type: kinds[i % kinds.length], strength: 50, x: h.x - 170 + (i % 10) * 38, y: h.y - 260 + Math.floor(i / 10) * 60 };
        m.health = monsterStats(m).health * 0.7;
        return m;
      });
      const gl = R.gl.getContext();
      const px = new Uint8Array(4);
      R.gl.info.autoReset = false;
      let calls = 0, triangles = 0, script = 0, rules = 0;
      const times = [];
      const once = (i) => {
        let t = performance.now();
        R.beforeTick(w);
        R.afterTick(w, step(w, []));
        h.health = 1e6;
        rules += performance.now() - t;
        R.gl.info.reset();
        t = performance.now();
        R.draw(w, 1, 1 / 30, null, null);
        script += performance.now() - t;
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        times.push(performance.now() - t);
        ({ calls, triangles } = R.gl.info.render);
      };
      once();
      const first = performance.now() - t0;
      for (let i = 0; i < 3; i++) once();
      times.length = script = rules = 0;
      const n = 6;
      for (let i = 0; i < n; i++) { once(); if (i % 4 === 3) await new Promise((r) => setTimeout(r)); }
      times.sort((a, b) => a - b);
      R.draw(w, 1, 1 / 30, null, null);
      const pic = document.createElement('canvas');
      pic.width = innerWidth; pic.height = innerHeight;
      const pen = pic.getContext('2d');
      for (const c of ['c', 'o']) pen.drawImage(document.getElementById(c), 0, 0, pic.width, pic.height);
      return { url: pic.toDataURL(), text: `step ${q}: ${times[n >> 1].toFixed(0)} ms a frame, script ${(script / n).toFixed(1)}, rules ${(rules / n).toFixed(1)}, ${calls} draws, ${(triangles / 1000).toFixed(0)}k triangles, first ${(first / 1000).toFixed(1)} s` };
    }, { q, count, touch: !!process.env.TOUCH, kind: process.env.TYPE, zoom: +(process.env.ZOOM || 0) });
    console.log(got.text);
    if (process.env.OUT) require('fs').writeFileSync(`${process.env.OUT}${q}.png`, Buffer.from(got.url.split(',')[1], 'base64'));
  }
  await b.close();
})();
