/* ==========================================================================
   LAST SEEN INDEX (/last-seen): newest File up top, then every File with
   search and category filters. Reads window.POSTS from js/data.js.
   Preview hosts can add ?demo to see the layout filled with sample Files.
   ========================================================================== */
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const no = (n) => 'File ' + String(n).padStart(2, '0');
  const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const DEMO = new URLSearchParams(location.search).has('demo') && !/techsidermy\.(store|shop)$/.test(location.hostname);

  let posts = (window.POSTS || []).slice();
  if (DEMO) {
    const sample = [
      ['Sony Mavica', 'The camera that saved photos to floppy disks', 'Cameras', '1997', 'Digital photos, 1.44 MB at a time: why a camera with a floppy drive briefly made sense.'],
      ['Nokia N-Gage', 'Nokia N-Gage: the taco phone', 'Phones', '2003', 'A phone that wanted to be a Game Boy, and the sideways call that became a meme.'],
      ['Nintendo 64DD', 'The 64DD: Nintendo’s Japan-only disk drive', 'Gaming', '1999', 'Rewritable disks, a modem and a dial-up network, sold mostly by mail and gone in a year.'],
      ['Apple Newton', 'Apple Newton: the PDA that was too early', 'Computing', '1993', 'Handwriting recognition, a famous cartoon about it and the handheld that came before the iPhone.'],
      ['HP TouchPad', 'HP TouchPad: dead in 49 days', 'Computing', '2011', 'A tablet launched, cut to $99 and discontinued in seven weeks, then sold out overnight.'],
      ['Philips DCC', 'Digital Compact Cassette: the tape that lost to MiniDisc', 'Audio', '1992', 'Digital audio on a cassette that also played your old tapes. Nobody bought it.'],
      ['Sony Aibo', 'Sony Aibo: the robot dog that got funerals', 'Oddities', '1999', 'Owners held memorial services when Sony stopped repairing them.']
    ];
    posts = posts.concat(sample.map(([device, title, category, year, dek], i) => ({ file: 0, device: device + ' · ' + year, title, category, dek, date: '', read: '', url: '#', demo: true, n: i + 2 })));
    $('#lsi-demo').hidden = false;
  }

  const real = posts.filter((p) => !p.demo);
  $('[data-stat="files"]').textContent = String(real.length).padStart(2, '0');
  $('[data-stat="latest"]').textContent = real[0] ? fmt(real[0].date).replace(/, \d{4}$/, '') : '—';

  const cover = (p, big) => p.image
    ? `<img src="${esc(p.image)}" alt="" loading="${big ? 'eager' : 'lazy'}">`
    : `<div class="lsi-fb"><span class="label">${p.demo ? 'File ' + String(p.n).padStart(2, '0') : no(p.file)}</span><b>${esc((p.device || '').split(' · ')[0])}</b><span class="lsi-fb-yr">${esc((p.device || '').split(' · ')[1] || '')}</span></div>`;
  const label = (p) => p.demo ? 'File ' + String(p.n).padStart(2, '0') : no(p.file);

  /* showcase: the File marked featured (or the newest), shown large */
  const lead = real.find((p) => p.featured) || real[0];
  if (lead) {
    $('#lsi-feature').innerHTML = `
      <article class="lsi-show">
        <a class="lsi-show-media brackets" href="${esc(lead.url)}" aria-label="${esc(lead.title)}"><span class="br tl"></span><span class="br tr"></span><span class="br bl"></span><span class="br bnr"></span>${cover(lead, true)}</a>
        <div class="lsi-show-body">
          <span class="label label--accent">Featured · ${label(lead)}${lead.category ? ' · ' + esc(lead.category) : ''}</span>
          <h2 class="lsi-show-title"><a href="${esc(lead.url)}">${esc(lead.title)}</a><span class="dot">.</span></h2>
          <p class="lsi-show-dek">${esc(lead.dek)}</p>
          <div class="lsi-show-meta"><span>${fmt(lead.date)}</span><span>${esc(lead.read)} read</span>${lead.device ? `<span>${esc(lead.device)}</span>` : ''}</div>
          <a class="btn" href="${esc(lead.url)}">Read the File</a>
        </div>
      </article>`;
  }

  /* categories: only the ones in use, with counts */
  const cats = ['All', ...[...new Set(posts.map((p) => p.category).filter(Boolean))].sort()];
  let cat = 'All', q = '';
  $('#lsi-cats').innerHTML = cats.map((c) => `<button type="button" class="chip" data-cat="${esc(c)}" aria-pressed="${c === 'All'}">${esc(c)}<span class="lsi-n">${c === 'All' ? posts.length : posts.filter((p) => p.category === c).length}</span></button>`).join('');

  function render() {
    const filtering = cat !== 'All' || q;
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = posts.filter((p) => (filtering || p !== lead))
      .filter((p) => cat === 'All' || p.category === cat)
      .filter((p) => words.every((w) => [p.title, p.dek, p.device, p.category].join(' ').toLowerCase().includes(w)));
    $('#lsi-grid').innerHTML = list.map((p) => `
      <a class="lsi-card${p.demo ? ' is-demo' : ''}" href="${esc(p.url)}"${p.demo ? ' aria-disabled="true" tabindex="-1"' : ''}>
        <div class="lsi-card-media">${cover(p)}</div>
        <div class="lsi-card-body">
          <span class="lsi-card-meta"><span>${label(p)}</span>${p.category ? `<span class="lsi-tag">${esc(p.category)}</span>` : ''}</span>
          <h3 class="lsi-card-title">${esc(p.title)}</h3>
          <p>${esc(p.dek)}</p>
          <span class="lsi-card-foot">${p.demo ? 'In the queue' : `${fmt(p.date)} · ${esc(p.read)} read`}</span>
        </div>
      </a>`).join('') + (!filtering && !DEMO ? `
      <div class="lsi-card lsi-card--next"><div class="lsi-card-media"><div class="lsi-fb"><span class="label">${no((lead ? lead.file : 0) + 1)}</span><b>In progress</b><span class="lsi-fb-yr">Filing soon</span></div></div>
        <div class="lsi-card-body"><span class="lsi-card-meta"><span>Up next</span></span><h3 class="lsi-card-title">The next File is already in progress</h3><p>A new one every week. The reel comes first on Instagram.</p></div></div>` : '');
    const shown = list.length + (filtering ? 0 : lead ? 1 : 0);
    $('[data-count]').textContent = filtering ? `${list.length} of ${posts.length}` : `${posts.length} total`;
    $('#lsi-empty').hidden = list.length > 0 || !filtering;
    $('.lsi-feature-sec').hidden = !!filtering;
    void shown;
  }
  $('#lsi-cats').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    cat = b.dataset.cat;
    document.querySelectorAll('#lsi-cats [data-cat]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    render();
  });
  let t = null;
  $('#lsi-q').addEventListener('input', (e) => { clearTimeout(t); t = setTimeout(() => { q = e.target.value.trim(); render(); }, 120); });
  document.addEventListener('click', (e) => { if (e.target.closest('.is-demo')) e.preventDefault(); });
  render();
})();
