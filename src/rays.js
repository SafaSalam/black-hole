import { traceRay } from './light.js';

const $ = (id) => document.getElementById(id);
const canvas = $('rays'), pen = canvas.getContext('2d');
const EYE = [-13, 0];
let aim = 0.235; // radians away from the middle of the hole

function draw() {
  const gravity = Number($('gravity').value);
  const box = canvas.getBoundingClientRect();
  canvas.width = Math.round(box.width * devicePixelRatio);
  canvas.height = Math.round(box.height * devicePixelRatio);
  const unit = Math.min(canvas.width / 30, canvas.height / 17);
  pen.setTransform(unit, 0, 0, -unit, canvas.width / 2, canvas.height / 2);
  pen.lineCap = pen.lineJoin = 'round';

  const ray = (angle) => traceRay(EYE, [Math.cos(angle), Math.sin(angle)], { gravity, limit: 40 });
  const stroke = ({ path }, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    for (const [x, y] of path) pen.lineTo(x, y);
    pen.stroke();
  };
  for (let i = -14; i <= 14; i++) {
    const traced = ray(i * 0.036);
    stroke(traced, traced.fellIn ? '#5e2f22' : '#6d6a86', 0.05);
  }
  const chosen = ray(aim);
  stroke(chosen, '#ffb35c', 0.16);

  pen.fillStyle = '#000';
  pen.strokeStyle = '#fff';
  pen.lineWidth = 0.06;
  pen.beginPath();
  pen.arc(0, 0, 1, 0, Math.PI * 2);
  pen.fill();
  pen.stroke();
  pen.fillStyle = '#fff';
  pen.beginPath();
  pen.arc(...EYE, 0.3, 0, Math.PI * 2);
  pen.fill();

  const degrees = Math.round(Math.abs(chosen.turned) * (180 / Math.PI));
  $('fate').textContent = chosen.fellIn ? 'This ray falls in. The pixel is black.'
    : degrees < 1 ? 'This ray goes straight past.'
    : degrees < 360 ? `This ray escapes, turned by ${degrees}°.`
    : `This ray circles the hole before it escapes, turned by ${degrees}° in total.`;
}

function point(event) {
  const box = canvas.getBoundingClientRect();
  const unit = Math.min(box.width / 30, box.height / 17);
  const x = (event.clientX - box.left - box.width / 2) / unit - EYE[0];
  const y = -(event.clientY - box.top - box.height / 2) / unit;
  setAim(Math.atan2(y, Math.max(0.5, x)));
}

function setAim(angle) {
  aim = Math.max(-0.6, Math.min(0.6, angle));
  $('aim').value = aim;
  draw();
}

canvas.addEventListener('pointerdown', (event) => { canvas.setPointerCapture(event.pointerId); point(event); });
canvas.addEventListener('pointermove', (event) => { if (canvas.hasPointerCapture(event.pointerId)) point(event); });
$('aim').addEventListener('input', (event) => setAim(Number(event.target.value)));
$('gravity').addEventListener('input', draw);
addEventListener('resize', draw);
setAim(aim);
