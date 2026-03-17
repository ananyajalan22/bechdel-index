const TMDB_KEY = 'd6896bfa90f53dad88a9e785c15804a4';
const TMDB_IMG = 'https://image.tmdb.org/t/p/w500';

let posters = {};
let activeFilters = { score: 'all', director: 'all', lead: 'all' };
let currentFilms = [...FILMS];

async function fetchPoster(tmdbId) {
  if (posters[tmdbId]) return posters[tmdbId];
  try {
    const res = await fetch(`https://api.themoviedb.org/3/movie/${tmdbId}?api_key=${TMDB_KEY}`);
    const data = await res.json();
    if (data.poster_path) {
      posters[tmdbId] = TMDB_IMG + data.poster_path;
      return posters[tmdbId];
    }
  } catch (e) {}
  return null;
}

function scoreColor(score) {
  return SCORE_COLORS[score] || '#888';
}

function renderStats(films) {
  const pass = films.filter(f => f.bechdel === 3).length;
  const fail = films.filter(f => f.bechdel === 0).length;
  const femaleDir = films.filter(f => f.directorGender === 'female').length;
  const avgDialogue = films.length
    ? Math.round(films.reduce((a, f) => a + f.dialogueRatio, 0) / films.length)
    : 0;

  animateNum('stat-pass', pass, '%', films.length);
  animateNum('stat-fail', fail, '%', films.length);
  animateNum('stat-female-dir', femaleDir, '%', films.length);
  document.getElementById('stat-avg-dialogue').textContent = avgDialogue + '%';
  document.getElementById('nav-count').textContent = films.length + ' films';
}

function animateNum(id, value, suffix, total) {
  const el = document.getElementById(id);
  const pct = total ? Math.round((value / total) * 100) : 0;
  let start = 0;
  const end = pct;
  const duration = 800;
  const step = (timestamp) => {
    if (!start) start = timestamp;
    const progress = Math.min((timestamp - start) / duration, 1);
    el.textContent = Math.round(progress * end) + suffix;
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function buildCard(film) {
  const color = scoreColor(film.bechdel);
  const card = document.createElement('div');
  card.className = 'film-card';
  card.style.animationDelay = Math.random() * 0.2 + 's';
  card.dataset.id = film.id;

  card.innerHTML = `
    <div class="card-img-wrap">
      <div class="card-img-placeholder" id="placeholder-${film.id}">${film.title}</div>
      <div class="card-overlay">
        <div class="card-overlay-text">${film.synopsis}</div>
      </div>
      <div class="card-score-bar" style="background:${color}"></div>
    </div>
    <div class="card-body">
      <div class="card-top">
        <div class="card-title">${film.title}</div>
        <div class="card-score" style="color:${color}">${film.bechdel}/3</div>
      </div>
      <div class="card-meta">
        <span class="card-year">${film.year}</span>
        <span class="card-director ${film.directorGender === 'female' ? 'female' : ''}">${film.director}</span>
      </div>
      <div class="card-tags">
        ${film.genre.map(g => `<span class="card-tag">${g}</span>`).join('')}
        ${film.leadGender === 'female' ? '<span class="card-tag" style="border-color:rgba(141,184,154,0.3);color:#8db89a">Female lead</span>' : ''}
      </div>
      <div class="card-dialogue">
        <div class="dialogue-bar">
          <div class="dialogue-fill" style="width:${film.dialogueRatio}%;background:${color}"></div>
        </div>
        <span class="dialogue-label">${film.dialogueRatio}% dialogue</span>
      </div>
    </div>
  `;

  card.addEventListener('click', () => openModal(film));

  // Load poster async
  if (TMDB_KEY !== 'YOUR_TMDB_API_KEY') {
    fetchPoster(film.tmdbId).then(url => {
      if (url) {
        const placeholder = document.getElementById(`placeholder-${film.id}`);
        if (placeholder) {
          const img = document.createElement('img');
          img.className = 'card-img';
          img.src = url;
          img.alt = film.title;
          img.loading = 'lazy';
          placeholder.replaceWith(img);
        }
      }
    });
  }

  return card;
}

function renderGrid(films) {
  const grid = document.getElementById('film-grid');
  grid.innerHTML = '';
  if (films.length === 0) {
    grid.innerHTML = '<div class="no-results">No films match this filter.</div>';
    return;
  }
  films.forEach(film => grid.appendChild(buildCard(film)));
  renderStats(films);
}

function applyFilters() {
  let filtered = [...FILMS];
  if (activeFilters.score !== 'all') {
    filtered = filtered.filter(f => f.bechdel === parseInt(activeFilters.score));
  }
  if (activeFilters.director !== 'all') {
    filtered = filtered.filter(f => f.directorGender === activeFilters.director);
  }
  if (activeFilters.lead !== 'all') {
    filtered = filtered.filter(f => f.leadGender === activeFilters.lead);
  }
  currentFilms = filtered;
  renderGrid(filtered);
}

function openModal(film) {
  const color = scoreColor(film.bechdel);
  const overlay = document.getElementById('modal-overlay');
  const inner = document.getElementById('modal-inner');

  const criteria = [
    { text: 'Has at least two named women', pass: film.bechdel >= 1 },
    { text: 'They talk to each other', pass: film.bechdel >= 2 },
    { text: 'About something other than a man', pass: film.bechdel >= 3 },
  ];

  let posterHtml = `<div class="modal-poster-placeholder">${film.title}</div>`;
  if (TMDB_KEY !== 'YOUR_TMDB_API_KEY' && posters[film.tmdbId]) {
    posterHtml = `<img class="modal-poster" src="${posters[film.tmdbId]}" alt="${film.title}" />`;
  }

  inner.innerHTML = `
    ${posterHtml}
    <div class="modal-content">
      <div class="modal-score-row">
        <div class="modal-score-num" style="color:${color}">${film.bechdel}</div>
        <div class="modal-score-label" style="color:${color}">${BECHDEL_LABELS[film.bechdel]}</div>
      </div>
      <div class="modal-title">${film.title}</div>
      <div class="modal-meta">${film.year} · Dir. ${film.director} · ${film.genre.join(', ')}</div>
      <div class="modal-synopsis">${film.synopsis}</div>
      <div class="modal-criteria">
        ${criteria.map(c => `
          <div class="criteria-row">
            <div class="criteria-icon ${c.pass ? 'pass' : 'fail'}">${c.pass ? '✓' : '✕'}</div>
            <span style="color:${c.pass ? 'var(--text)' : 'var(--text-muted)'}">${c.text}</span>
          </div>
        `).join('')}
      </div>
      <div class="modal-dialogue-section">
        <div class="modal-dialogue-label">Female dialogue ratio</div>
        <div class="modal-dialogue-bar">
          <div class="modal-dialogue-fill" style="width:${film.dialogueRatio}%;background:${color}"></div>
        </div>
        <div class="modal-dialogue-num" style="color:${color}">${film.dialogueRatio}%</div>
      </div>
    </div>
  `;

  // Load poster for modal
  if (TMDB_KEY !== 'YOUR_TMDB_API_KEY') {
    fetchPoster(film.tmdbId).then(url => {
      if (url) {
        const placeholder = inner.querySelector('.modal-poster-placeholder');
        if (placeholder) {
          const img = document.createElement('img');
          img.className = 'modal-poster';
          img.src = url;
          img.alt = film.title;
          placeholder.replaceWith(img);
        }
      }
    });
  }

  overlay.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

// Event listeners
document.querySelectorAll('.pill').forEach(pill => {
  pill.addEventListener('click', () => {
    const filter = pill.dataset.filter;
    const value = pill.dataset.value;
    activeFilters[filter] = value;
    document.querySelectorAll(`.pill[data-filter="${filter}"]`).forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    applyFilters();
  });
});

document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-overlay').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

// Init
renderGrid(FILMS);