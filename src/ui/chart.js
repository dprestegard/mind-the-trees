// The country as a printed map, shared by the war room and the navigator's
// strip map. Home is on the left, the silos on the right, and what is to your
// right when flying is toward the bottom.

export function paintCountry(world, { scale, z0, z1 }) {
  const { map, terrain } = world;
  const half = map.east;
  const canvas = document.createElement('canvas');
  const W = Math.round((z1 - z0) * scale);
  const H = Math.round(half * 2 * scale);
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const image = c.createImageData(W, H);
  const step = 1 / scale;
  for (let j = 0; j < H; j++) {
    const x = j * step - half;
    for (let i = 0; i < W; i++) {
      const z = i * step + z0;
      const hill = terrain.hillAt(x, z);
      const slope = (terrain.groundAt(x - 30, z - 30) - terrain.groundAt(x + 30, z + 30)) / 85;
      const field = ((Math.floor(x / 260) * 7 + Math.floor(z / 330) * 13) % 3 + 3) % 3;
      let col = [[190, 176, 118], [160, 166, 104], [205, 186, 126]][field];
      if (hill > 8) col = [122, 138, 90];
      if (hill > 60) col = [138, 124, 88];
      if (hill > 120) col = [160, 142, 112];
      if (terrain.waterAt(x, z) || Math.abs(x - terrain.riverX(z)) < 30) col = [96, 138, 160];
      else if (Math.abs(x - terrain.roadX(z)) < 16) col = [130, 100, 70];
      const shade = Math.max(0.68, Math.min(1.28, 1 + slope * 1.1));
      const k = (j * W + i) * 4;
      image.data[k] = col[0] * shade;
      image.data[k + 1] = col[1] * shade;
      image.data[k + 2] = col[2] * shade;
      image.data[k + 3] = 255;
    }
  }
  c.putImageData(image, 0, 0);
  const px = (z) => (z - z0) * scale;
  const py = (x) => (x + half) * scale;
  c.fillStyle = '#2f4a2a';
  for (const belt of map.belts) {
    for (let x = -half + 400; x < half - 400; x += 70) {
      if (terrain.hillAt(x, belt.z) < 14) c.fillRect(px(belt.z) - 1, py(x), 2, 2);
    }
  }
  for (const v of map.villages) {
    c.fillStyle = '#7a3428';
    for (const [dx, dz] of [[0, 0], [70, 60], [-60, 90], [90, -80], [-80, -40]]) c.fillRect(px(v.z + dz), py(v.x + dx), 3, 3);
  }
  return canvas;
}
