const BACKGROUNDS = {
  shuriken: { label: 'Shuriken sky', src: 'backgrounds/shuriken-sky.webp', fit: 'cover' },
  night: { label: 'Shuriken night', src: 'backgrounds/shuriken-night.webp', fit: 'cover' },
  stars: { label: 'ASCII starfield', src: 'backgrounds/stars.webp', fit: 'cover' },
  globe: {
    label: 'Globe and starfield',
    src: 'backgrounds/globe.webp',
    fit: 'globe',
    behind: 'backgrounds/stars.webp',
  },
  none: { label: 'Plain' },
};

const DEFAULT_BACKGROUND = 'shuriken';
const ASCII_OPACITY = 0.65;

function currentBackground() {
  const type = state.background?.type;
  return BACKGROUNDS[type] ? type : DEFAULT_BACKGROUND;
}

function applyBackground() {
  const background = BACKGROUNDS[currentBackground()];
  const image = byId('backdrop');
  const stars = byId('behind');
  stars.hidden = !background.behind;
  if (background.behind) stars.src = background.behind;
  image.hidden = !background.src;
  if (!background.src) return;
  image.src = background.src;
  image.className = background.fit;
  image.style.opacity = background.fit === 'globe' ? 1 : ASCII_OPACITY;
}

function thumbnail(id, { label, src, behind }) {
  const preview = createElement('span', { className: 'preview' });
  for (const file of [behind, src]) {
    if (file) preview.append(createElement('img', { src: file, alt: '' }));
  }
  return createElement(
    'button',
    {
      type: 'button',
      className: 'thumb',
      ariaPressed: String(id === currentBackground()),
      onclick: () => {
        state.background = { type: id };
        save();
        applyBackground();
        byId('picker').close();
      },
    },
    preview,
    label,
  );
}

byId('background').onclick = () => {
  const thumbnails = Object.entries(BACKGROUNDS).map(([id, b]) => thumbnail(id, b));
  byId('thumbs').replaceChildren(...thumbnails);
  byId('picker').showModal();
};

applyBackground();
