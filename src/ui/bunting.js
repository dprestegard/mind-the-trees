// General Bunting, drawn. tools: { rect, shape, disc, line } of a small canvas.
// mouth: how far open, 0 to 1. glum: how far the moustache has gone down.

export function drawBunting({ rect, shape, disc, line }, x, y, k, { time = 0, mouth = 0, apron = false, glum = 0 } = {}) {
  const b = Math.sin(time * 2) * k;
  shape(apron ? '#7a8a62' : '#5a6440', [x - 20 * k, y + b], [x + 20 * k, y + b], [x + 24 * k, y + 60 * k], [x - 24 * k, y + 60 * k]);
  if (apron) rect(x - 13 * k, y + 12 * k + b, 26 * k, 48 * k, '#d8c9a0');
  else for (let i = 0; i < 8; i++) rect(x - 17 * k + (i % 4) * 4 * k, y + 10 * k + Math.floor(i / 4) * 4 * k + b, 3 * k, 3 * k, ['#c8382a', '#f2c14e', '#3d5a8a', '#e8e2d2'][(i * 3) % 4]);
  disc(x, y - 12 * k + b, 15 * k, '#e8ac88');
  rect(x - 8 * k, y - 15 * k + b, 3 * k, 3 * k, '#2b2418');
  rect(x + 5 * k, y - 15 * k + b, 3 * k, 3 * k, '#2b2418');
  line('#e8e2d2', 2 * k, [x - 11 * k, y - (19 - glum * 2) * k + b], [x - 3 * k, y - (19 + glum * 2) * k + b]);
  line('#e8e2d2', 2 * k, [x + 3 * k, y - (19 + glum * 2) * k + b], [x + 11 * k, y - (19 - glum * 2) * k + b]);
  disc(x + k, y - 9 * k + b, 3.6 * k, '#d8907a');
  shape('#d8d2c2', [x - 11 * k, y - (3 - glum * 2) * k + b], [x + k, y - 6 * k + b], [x + 13 * k, y - (3 - glum * 2) * k + b], [x + k, y - 2 * k + b]);
  rect(x - 4 * k, y - k + b, 9 * k, (1 + mouth * 4) * k, '#5a2a22');
  if (apron) {
    shape('#e0c070', [x - 22 * k, y - 22 * k + b], [x + 22 * k, y - 22 * k + b], [x + 11 * k, y - 34 * k + b], [x - 11 * k, y - 34 * k + b]);
    rect(x - 12 * k, y - 25 * k + b, 24 * k, 2 * k, '#8c3a2c');
  } else {
    shape('#5a6440', [x - 15 * k, y - 24 * k + b], [x + 15 * k, y - 24 * k + b], [x + 20 * k, y - 36 * k + b], [x - 20 * k, y - 36 * k + b]);
    rect(x - 17 * k, y - 25 * k + b, 35 * k, 3 * k, '#2b2418');
    disc(x, y - 30 * k + b, 3.4 * k, '#e8b820');
  }
}
