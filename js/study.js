/* ==========================================================================
   SPECIMEN STUDY (home page): an interactive dissection.
   Tap or hover a part to read what it did. Swipe or use the arrows to change
   devices. Drawings are original line work: no logos or brand marks.
   To add a device, copy a block in STUDY: give each part an id that matches
   a <g class="pt" data-p="…"> in its svg, a pad position [x, y] and its text.
   ========================================================================== */
(function () {
  const root = document.querySelector('[data-study]');
  if (!root) return;

  const INK = 'var(--ink)';
  const STUDY = [
    {
      key: 'dmg', name: 'Game Boy', model: 'DMG-01', year: '1989',
      record: [['Released', 'April 1989, Japan'], ['Display', '160 × 144 · 4 shades'], ['Power', '4 × AA']],
      parts: [
        ['shell', 'Front shell', [22, 22], 'Gray ABS plastic with one rounded corner, made to take drops. Plenty of them still work.'],
        ['lcd', 'LCD module', [272, 22], 'A 160 × 144 reflective screen in four shades. No backlight: you played wherever the light was good.'],
        ['cart', 'Cartridge connector', [462, 22], '32 pins. Games ran straight off the cartridge’s ROM. Nothing to install, nothing to load.'],
        ['cpu', 'Main board', [272, 152], 'A Sharp CPU at about 4.19 MHz with 8 KB of work RAM and 8 KB of video RAM. One photo on your phone is hundreds of times bigger.'],
        ['dpad', 'D-pad', [22, 402], 'The cross-shaped pad came out of Gunpei Yokoi’s Game & Watch designs. Nintendo patented it.'],
        ['ab', 'A and B buttons', [140, 402], 'Hard caps over rubber domes. Press one and a conductive pad closes a circuit on the board.'],
        ['ss', 'Start and Select', [22, 492], 'Two rubber pills that press straight onto contacts on the board.'],
        ['spk', 'Speaker', [158, 482], 'One small mono speaker. Plug in headphones and the four-channel sound chip played in stereo.'],
        ['wheels', 'Contrast and volume', [240, 402], 'Contrast on the left side, volume on the right. Thumbwheels you set by feel.'],
        ['batt', 'Batteries', [372, 392], 'Four AA cells. Roughly 10 to 30 hours of play, depending on the game and the batteries.'],
        ['link', 'Link port', [512, 392], 'A serial port for the link cable. Two players, two screens, years before wireless.'],
        ['screws', 'Tri-wing screws', [512, 462], 'Six tri-wing screws hold the back on: a three-lobed head picked to keep people out.']
      ],
      svg: `
      <g class="pt" data-p="shell"><rect class="hit" x="26" y="26" width="218" height="348"/>
        <path d="M30 30 H240 V324 A46 46 0 0 1 194 370 H30 Z" fill="#DCDDD8" stroke="${INK}" stroke-width="1.2"/>
        <rect x="50" y="52" width="170" height="126" rx="3" fill="#6B6F75" stroke="${INK}"/>
        <rect x="84" y="66" width="104" height="96" fill="#C2CABD" stroke="${INK}" stroke-width=".8"/>
        <rect x="60" y="98" width="5" height="5" fill="var(--accent)"/>
        <rect x="55" y="252" width="46" height="18" fill="none" stroke="#9A9D98"/><rect x="69" y="238" width="18" height="46" fill="none" stroke="#9A9D98"/>
        <circle cx="168" cy="268" r="13" fill="none" stroke="#9A9D98"/><circle cx="206" cy="252" r="13" fill="none" stroke="#9A9D98"/>
        <rect x="88" y="318" width="26" height="7" rx="3.5" fill="none" stroke="#9A9D98" transform="rotate(-25 101 321)"/><rect x="122" y="318" width="26" height="7" rx="3.5" fill="none" stroke="#9A9D98" transform="rotate(-25 135 321)"/>
        <path d="M188 330 l14 -14 M196 338 l14 -14 M204 346 l14 -14 M212 354 l14 -14 M180 322 l14 -14" stroke="#8C8F8A" stroke-width="2"/>
      </g>
      <g class="pt" data-p="lcd"><rect class="hit" x="276" y="26" width="178" height="118"/>
        <rect x="280" y="30" width="170" height="110" fill="#4C6B5A" stroke="${INK}"/>
        <rect x="294" y="42" width="118" height="86" fill="#C2CABD" stroke="${INK}" stroke-width=".8"/>
        <rect x="416" y="66" width="34" height="34" fill="#C9963A" stroke="${INK}" stroke-width=".8"/>
        <path d="M420 72 H446 M420 78 H446 M420 84 H446 M420 90 H446" stroke="#8A6524" stroke-width=".8"/>
      </g>
      <g class="pt" data-p="cart"><rect class="hit" x="466" y="26" width="108" height="48"/>
        <rect x="470" y="34" width="100" height="32" fill="#26292C" stroke="${INK}"/>
        <path d="${Array.from({ length: 16 }, (_, i) => `M${476 + i * 5.8} 40 V60`).join(' ')}" stroke="#C9963A" stroke-width="2"/>
      </g>
      <g class="pt" data-p="cpu"><rect class="hit" x="276" y="156" width="298" height="208"/>
        <rect x="280" y="160" width="290" height="200" fill="#4C6B5A" stroke="${INK}"/>
        <path d="M364 216 H392 V196 H470 M364 228 H392 V262 H470 M332 248 V300 H420 V330 M470 214 H540 V300 M300 300 H332 M480 250 H520" stroke="#86A091" stroke-width="1.1" fill="none"/>
        <rect x="300" y="184" width="64" height="64" fill="#1F2225" stroke="${INK}"/>
        <rect x="314" y="198" width="36" height="36" fill="none" stroke="#3A3E42"/>
        <rect x="392" y="186" width="78" height="30" fill="#1F2225" stroke="${INK}"/><rect x="392" y="230" width="78" height="30" fill="#1F2225" stroke="${INK}"/>
        <rect x="496" y="184" width="48" height="22" fill="#1F2225" stroke="${INK}"/>
        <rect x="300" y="276" width="18" height="10" fill="#C9963A"/><rect x="326" y="276" width="18" height="10" fill="#C9963A"/><rect x="456" y="296" width="12" height="20" fill="#C9963A"/>
        <rect x="520" y="306" width="36" height="36" fill="#9EA3A8" stroke="${INK}"/><rect x="532" y="318" width="12" height="12" fill="#26292C"/>
      </g>
      <g class="pt" data-p="dpad"><rect class="hit" x="40" y="414" width="76" height="76"/>
        <rect x="50" y="440" width="56" height="22" rx="3" fill="#26292C" stroke="${INK}"/><rect x="67" y="423" width="22" height="56" rx="3" fill="#26292C" stroke="${INK}"/>
      </g>
      <g class="pt" data-p="ab"><rect class="hit" x="146" y="412" width="84" height="56"/>
        <circle cx="168" cy="448" r="15" fill="#7A3555" stroke="${INK}"/><circle cx="208" cy="432" r="15" fill="#7A3555" stroke="${INK}"/>
      </g>
      <g class="pt" data-p="ss"><rect class="hit" x="34" y="512" width="116" height="30"/>
        <rect x="40" y="520" width="46" height="13" rx="6.5" fill="#8E9196" stroke="${INK}"/><rect x="98" y="520" width="46" height="13" rx="6.5" fill="#8E9196" stroke="${INK}"/>
      </g>
      <g class="pt" data-p="spk"><rect class="hit" x="168" y="494" width="68" height="68"/>
        <circle cx="202" cy="528" r="30" fill="#26292C" stroke="${INK}"/><circle cx="202" cy="528" r="17" fill="#474A4E"/><circle cx="202" cy="528" r="5" fill="#9EA3A8"/>
      </g>
      <g class="pt" data-p="wheels"><rect class="hit" x="248" y="414" width="112" height="56"/>
        <circle cx="276" cy="442" r="20" fill="#B5B9BD" stroke="${INK}"/><circle cx="276" cy="442" r="6" fill="#26292C"/>
        <circle cx="332" cy="442" r="20" fill="#B5B9BD" stroke="${INK}"/><circle cx="332" cy="442" r="6" fill="#26292C"/>
      </g>
      <g class="pt" data-p="batt"><rect class="hit" x="380" y="400" width="124" height="100"/>
        ${[0, 1, 2, 3].map((i) => `<rect x="${384 + i * 30}" y="410" width="24" height="84" rx="2" fill="#E6E7E3" stroke="${INK}"/><rect x="${391 + i * 30}" y="404" width="10" height="6" fill="#9EA3A8" stroke="${INK}" stroke-width=".8"/><rect x="${384 + i * 30}" y="440" width="24" height="18" fill="#B9BEC3"/>`).join('')}
      </g>
      <g class="pt" data-p="link"><rect class="hit" x="514" y="404" width="60" height="44"/>
        <rect x="520" y="410" width="48" height="32" fill="#26292C" stroke="${INK}"/><rect x="530" y="418" width="28" height="14" fill="none" stroke="#6B6F75"/>
      </g>
      <g class="pt" data-p="screws"><rect class="hit" x="514" y="474" width="62" height="88"/>
        ${[[528, 488], [554, 488], [528, 516], [554, 516], [528, 544], [554, 544]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#B5B9BD" stroke="${INK}"/><path d="M${x} ${y} V${y - 5} M${x} ${y} l4.3 2.5 M${x} ${y} l-4.3 2.5" stroke="${INK}" stroke-width="1.1"/>`).join('')}
      </g>`
    },
    {
      key: 'walkman', name: 'Walkman', model: 'TPS-L2', year: '1979', vb: '0 -40 600 480',
      record: [['Released', 'July 1979, Japan'], ['Format', 'Compact cassette · playback only'], ['Power', '2 × AA']],
      parts: [
        ['case', 'Metal case', [22, 22], 'Blue and silver metal, barely bigger than the cassette it plays. It made music something you carried.'],
        ['hot', 'Hotline button', [300, 22], 'The orange button. Press it and a built-in mic talks over the music, so you could chat without taking the headphones off.'],
        ['heads', 'Playback head', [352, 22], 'Reads the magnetic signal off the tape. There was no record head: the first Walkman could only play.'],
        ['capstan', 'Capstan and pinch roller', [472, 22], 'Grips the tape and pulls it past the head at a steady 4.76 cm per second.'],
        ['fly', 'Flywheel', [352, 132], 'A heavy disc that evens out the motor so the music doesn’t warble.'],
        ['motor', 'Motor and belt', [500, 152], 'A small DC motor drives the flywheel and reels through a rubber belt.'],
        ['jacks', 'Two headphone jacks', [22, 262], 'Two jacks so two people could listen to the same tape together.'],
        ['batt', 'Batteries', [182, 262], 'Two AA cells under a sliding door.'],
        ['phones', 'Headphones', [392, 282], 'Light foam headphones made for walking around, not for sitting by a stereo.']
      ],
      svg: `
      <g class="pt" data-p="case"><rect class="hit" x="36" y="36" width="288" height="206"/>
        <rect x="40" y="44" width="280" height="194" rx="8" fill="#C9CED3" stroke="${INK}" stroke-width="1.2"/>
        <rect x="40" y="44" width="280" height="38" rx="8" fill="#5E7896" stroke="${INK}"/><rect x="40" y="70" width="280" height="12" fill="#5E7896"/>
        <rect x="70" y="100" width="220" height="114" rx="4" fill="#2E3236" stroke="${INK}"/>
        <circle cx="130" cy="157" r="22" fill="#D8D9D5"/><circle cx="130" cy="157" r="8" fill="#2E3236"/>
        <circle cx="230" cy="157" r="22" fill="#D8D9D5"/><circle cx="230" cy="157" r="8" fill="#2E3236"/>
        <rect x="152" y="150" width="56" height="14" fill="#4A4E53"/>
        ${[0, 1, 2, 3].map((i) => `<rect x="${64 + i * 52}" y="30" width="40" height="14" fill="#9EA3A8" stroke="${INK}"/>`).join('')}
      </g>
      <g class="pt" data-p="hot"><rect class="hit" x="268" y="22" width="40" height="28"/>
        <rect x="274" y="30" width="28" height="14" fill="var(--accent)" stroke="${INK}"/>
      </g>
      <g class="pt" data-p="heads"><rect class="hit" x="356" y="44" width="104" height="60"/>
        <rect x="360" y="56" width="96" height="40" fill="#B9BEC3" stroke="${INK}"/><rect x="392" y="48" width="32" height="26" fill="#6B6F74" stroke="${INK}"/><path d="M400 56 H416" stroke="#C9963A" stroke-width="2"/>
      </g>
      <g class="pt" data-p="capstan"><rect class="hit" x="476" y="44" width="96" height="60"/>
        <circle cx="506" cy="74" r="20" fill="#26292C" stroke="${INK}"/><circle cx="506" cy="74" r="6" fill="#6B6F74"/>
        <circle cx="550" cy="74" r="7" fill="#B9BEC3" stroke="${INK}"/>
      </g>
      <g class="pt" data-p="fly"><rect class="hit" x="356" y="136" width="132" height="124"/>
        <circle cx="420" cy="196" r="58" fill="#B9BEC3" stroke="${INK}"/><circle cx="420" cy="196" r="44" fill="none" stroke="#8E9399"/><circle cx="420" cy="196" r="10" fill="#6B6F74" stroke="${INK}"/>
      </g>
      <g class="pt" data-p="motor"><rect class="hit" x="482" y="156" width="96" height="88"/>
        <path d="M420 138 L540 166 M420 254 L540 226" stroke="#26292C" stroke-width="3" fill="none"/>
        <circle cx="540" cy="196" r="30" fill="#6B6F74" stroke="${INK}"/><circle cx="540" cy="196" r="9" fill="#26292C"/>
      </g>
      <g class="pt" data-p="jacks"><rect class="hit" x="36" y="276" width="124" height="60"/>
        <rect x="44" y="286" width="44" height="40" fill="#26292C" stroke="${INK}"/><circle cx="66" cy="306" r="8" fill="#B9BEC3"/>
        <rect x="104" y="286" width="44" height="40" fill="#26292C" stroke="${INK}"/><circle cx="126" cy="306" r="8" fill="#B9BEC3"/>
      </g>
      <g class="pt" data-p="batt"><rect class="hit" x="190" y="276" width="140" height="80"/>
        ${[0, 1].map((i) => `<rect x="198" y="${286 + i * 34}" width="116" height="26" rx="2" fill="#E6E7E3" stroke="${INK}"/><rect x="314" y="${293 + i * 34}" width="7" height="12" fill="#9EA3A8" stroke="${INK}" stroke-width=".8"/><rect x="228" y="${286 + i * 34}" width="22" height="26" fill="#B9BEC3"/>`).join('')}
      </g>
      <g class="pt" data-p="phones"><rect class="hit" x="396" y="292" width="182" height="120"/>
        <path d="M440 380 V340 C440 300 534 300 534 340 V380" stroke="#9EA3A8" stroke-width="5" fill="none"/>
        <rect x="414" y="358" width="46" height="46" rx="23" fill="#E7A35E" stroke="${INK}"/><rect x="514" y="358" width="46" height="46" rx="23" fill="#E7A35E" stroke="${INK}"/>
        <circle cx="437" cy="381" r="9" fill="#26292C"/><circle cx="537" cy="381" r="9" fill="#26292C"/>
      </g>`
    }
  ];

  let dev = 0, sel = -1, auto = null, touched = false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad2 = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  root.innerHTML = `
    <div class="study-stage brackets" data-stage><span class="br tl"></span><span class="br tr"></span><span class="br bl"></span><span class="br bnr"></span>
      <svg class="study-svg" viewBox="0 0 600 600" role="img" aria-label=""></svg>
      <div class="study-nav">
        <button type="button" class="study-arrow" data-go="-1" aria-label="Previous device">←</button>
        <div class="study-dots" role="tablist" aria-label="Devices">${STUDY.map((d, i) => `<button type="button" role="tab" data-dev="${i}" aria-label="${esc(d.name)} ${esc(d.model)}"></button>`).join('')}</div>
        <button type="button" class="study-arrow" data-go="1" aria-label="Next device">→</button>
      </div>
    </div>
    <div class="study-panel">
      <span class="label label--accent" data-count></span>
      <h3 class="h2 mt-1" data-title></h3>
      <div class="record mt-2"><header><span class="label">Specimen record</span><span class="label" data-year></span></header><dl data-record></dl></div>
      <ol class="study-parts" data-parts></ol>
      <div class="study-detail" data-detail aria-live="polite"></div>
    </div>`;

  const $ = (s) => root.querySelector(s), $$ = (s) => [...root.querySelectorAll(s)];
  const svg = $('.study-svg');

  function draw() {
    const d = STUDY[dev];
    svg.classList.add('swap');
    setTimeout(() => {
      svg.innerHTML = d.svg + d.parts.map(([id, , [x, y]], i) => `<g class="np" data-np="${id}" transform="translate(${x} ${y})"><rect width="20" height="14"/><text x="10" y="10.5">${pad2(i + 1)}</text></g>`).join('');
      svg.setAttribute('viewBox', d.vb || '0 0 600 600');
      svg.setAttribute('aria-label', `Dissected ${d.name} ${d.model}, ${d.parts.length} parts. Select a part to read about it.`);
      svg.classList.remove('swap');
      $$('.study-svg .pt').forEach((g) => {
        const i = d.parts.findIndex((p) => p[0] === g.dataset.p);
        g.addEventListener('mouseenter', () => { if (matchMedia('(hover: hover)').matches) pick(i, true); });
        g.addEventListener('click', () => pick(i, true));
      });
      paint();
    }, reduce ? 0 : 180);
    $('[data-count]').textContent = `Specimen study · ${pad2(dev + 1)} of ${pad2(STUDY.length)}`;
    $('[data-title]').innerHTML = `${esc(d.name)} <span class="nw">${esc(d.model)}<span class="dot">.</span></span>`;
    $('[data-year]').textContent = d.year;
    $('[data-record]').innerHTML = d.record.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    $('[data-parts]').innerHTML = d.parts.map(([id, name], i) => `<li><button type="button" data-part="${i}"><span class="sp-n">${pad2(i + 1)}</span><span class="sp-name">${esc(name)}</span></button></li>`).join('');
    $$('[data-part]').forEach((b) => b.addEventListener('click', () => pick(+b.dataset.part, true)));
    $$('[data-dev]').forEach((b, i) => b.setAttribute('aria-selected', String(i === dev)));
  }
  function paint() {
    const d = STUDY[dev], id = sel >= 0 ? d.parts[sel][0] : null;
    svg.classList.toggle('focus', sel >= 0);
    $$('.study-svg .pt').forEach((g) => g.classList.toggle('on', g.dataset.p === id));
    $$('.study-svg .np').forEach((g) => g.classList.toggle('on', g.dataset.np === id));
    $$('[data-part]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.part === sel)));
    const p = sel >= 0 ? d.parts[sel] : null;
    $('[data-detail]').innerHTML = p
      ? `<span class="label">${pad2(sel + 1)} · ${esc(p[1])}</span><p>${esc(p[3])}</p>`
      : `<span class="label">Select a part</span><p>Tap any component on the plate to see what it did.</p>`;
    const on = root.querySelector(`[data-part="${sel}"]`);
    if (on && touched && window.innerWidth <= 760) on.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
  function pick(i, byUser) {
    if (byUser) { touched = true; stop(); }
    sel = i; paint();
  }
  function go(n) {
    dev = (dev + n + STUDY.length) % STUDY.length; sel = -1; draw();
  }
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => { touched = true; stop(); go(+b.dataset.go); }));
  root.addEventListener('click', (e) => { const b = e.target.closest('[data-dev]'); if (b) { touched = true; stop(); dev = +b.dataset.dev; sel = -1; draw(); } });

  /* swipe the plate to change devices */
  let x0 = null, y0 = null;
  const stage = $('[data-stage]');
  stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; y0 = e.clientY; });
  stage.addEventListener('pointerup', (e) => {
    if (x0 == null) return;
    const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) { touched = true; stop(); go(dx < 0 ? 1 : -1); }
  });
  root.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && e.target.closest('.study-stage')) go(1);
    if (e.key === 'ArrowLeft' && e.target.closest('.study-stage')) go(-1);
  });

  /* until someone touches it, walk through the parts while it's on screen */
  function start() { if (reduce || touched || auto) return; auto = setInterval(() => { sel = (sel + 1) % STUDY[dev].parts.length; paint(); }, 2600); }
  function stop() { clearInterval(auto); auto = null; }
  new IntersectionObserver((es) => es.forEach((en) => (en.isIntersecting ? start() : stop())), { threshold: 0.35 }).observe(root);

  draw();
})();
