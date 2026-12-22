import { VIEW, createRenderer, screenToPhoto } from './renderer.js';

const $ = (id) => document.getElementById(id);
const canvas = $('space');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PIXELS = 700_000; // more than this makes phones hot for little gain

let renderer;
let at = [0, 0], goal = null, clock = 0, last = 0, playing = !calm;
let quality = 1, slowest = 1, times = [];

function fit() {
  const w = innerWidth * devicePixelRatio, h = innerHeight * devicePixelRatio;
  const scale = Math.min(1, Math.sqrt(PIXELS / (w * h))) * quality;
  renderer.resize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
}

// Until someone takes over, the photo drifts past along the longer side of the
// screen, so it starts out whole and recognisable.
function drift(seconds) {
  const long = innerHeight > innerWidth ? 0 : 1;
  const [x, y] = screenToPhoto(...(long ? [innerWidth, innerHeight / 2] : [innerWidth / 2, 0]), innerWidth, innerHeight);
  const reach = 0.64 * Math.cos((seconds / 22) * Math.PI * 2);
  return [x * reach + 0.6, y * reach + 0.3];
}

function render() {
  renderer.draw({ time: clock, gravity: Number($('gravity').value), photoAt: at, camAngle: VIEW.camAngle + 0.06 * Math.sin(clock / 9) });
}

// Lower the resolution if the graphics card can't keep up, and only raise it
// back to a level that hasn't already been too slow.
function adjust(ms) {
  times.push(ms);
  // Decide after 20 frames, or sooner when each one is painfully slow. Taking
  // the middle value ignores one-off gaps, like switching tabs.
  if (times.length < 20 && (times.length < 5 || times.reduce((a, b) => a + b) < 1500)) return;
  const middle = times.sort((a, b) => a - b)[times.length >> 1];
  times = [];
  if (middle > 36 && quality > 0.3) {
    slowest = quality;
    quality = Math.max(0.3, quality * 0.8);
    fit();
  } else if (middle < 18 && quality * 1.12 < slowest) {
    quality = Math.min(1, quality * 1.12);
    fit();
  }
}

function frame(now) {
  const ms = now - last;
  last = now;
  adjust(ms);
  const step = Math.min(0.1, ms / 1000);
  clock += step;
  if (goal) {
    const ease = 1 - Math.exp(-step * 9);
    at = [at[0] + (goal[0] - at[0]) * ease, at[1] + (goal[1] - at[1]) * ease];
  } else at = drift(clock);
  render();
  if (playing) requestAnimationFrame(frame);
}

function setPlaying(on) {
  playing = on;
  $('play').textContent = on ? 'Pause' : 'Play';
  if (on) {
    last = performance.now();
    requestAnimationFrame(frame);
  }
}

// When paused, or with reduced motion, still answer whatever the person does.
function refresh() {
  if (playing) return;
  if (goal) at = goal;
  render();
}

function moveTo(event) {
  goal = screenToPhoto(event.clientX, event.clientY, innerWidth, innerHeight);
  $('hint').hidden = true;
  refresh();
}

function connect() {
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    moveTo(event);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (canvas.hasPointerCapture(event.pointerId)) moveTo(event);
  });
  canvas.addEventListener('keydown', (event) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key];
    if (!move) return;
    event.preventDefault();
    const [x, y] = goal ?? at;
    goal = [x + move[0], y + move[1]];
    $('hint').hidden = true;
    refresh();
  });
  $('gravity').addEventListener('input', refresh);
  $('play').addEventListener('click', () => setPlaying(!playing));
  addEventListener('resize', () => { fit(); refresh(); });

  $('file').addEventListener('change', async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      const side = Math.min(image.width, image.height), size = 1024;
      const square = Object.assign(document.createElement('canvas'), { width: size, height: size });
      square.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) * 0.4, side, side, 0, 0, size, size);
      renderer.setPhoto(square);
      canvas.setAttribute('aria-label', 'Your photo floating behind a black hole that bends its light');
      $('message').textContent = '';
      refresh();
    } catch {
      $('message').textContent = "This photo can't be opened. Try a JPG or PNG.";
    }
  });

  $('save').addEventListener('click', () => {
    render(); // the picture is only readable straight after drawing
    canvas.toBlob((blob) => {
      const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'black-hole.png' });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    });
  });
}

try {
  renderer = createRenderer(canvas);
  const cat = new Image();
  cat.src = 'images/cat.jpg';
  await cat.decode();
  renderer.setPhoto(cat);
  fit();
  connect();
  at = drift(0);
  if (calm) {
    at = [-3.4, 1.2];
    $('play').textContent = 'Play';
    render();
  } else setPlaying(true);
} catch (error) {
  console.error(error);
  document.body.classList.add('failed');
  $('message').textContent = "This browser can't draw the black hole. Try an up-to-date Chrome, Safari or Firefox.";
}
