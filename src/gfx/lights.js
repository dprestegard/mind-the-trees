// The time of day of each raid: where the sun (or moon) is, and what colour
// everything goes under it.

const unit = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};

// The light is always behind your right shoulder, so that the bomber's shadow
// falls ahead and to the left, where you can see it and judge your height.
export const LIGHTS = {
  // Raid 2: a low morning sun.
  morning: {
    sun: unit([0.55, 0.62, -0.56]),
    horizon: [0.91, 0.72, 0.62], midsky: [0.66, 0.68, 0.79], zenith: [0.27, 0.40, 0.66],
    ambientLow: [0.40, 0.34, 0.32], ambientHigh: [0.55, 0.60, 0.74], sunlight: [0.82, 0.66, 0.46], shade: [0.47, 0.45, 0.58],
    glow: [0.22, 0.12, 0.02], halo: [0.26, 0.17, 0.06], disc: [1.0, 0.94, 0.78], discSize: 0.99935,
    cloudLit: [1.0, 0.84, 0.70], cloudDark: [0.72, 0.64, 0.74], cloudCover: 0.54, mountain: [0.56, 0.50, 0.66],
    fog: 1550, stars: 0, mist: [0.95, 0.88, 0.86], tint: [1, 1, 1],
  },
  // Raid 1: the sun only just up, everything rose and long.
  dawn: {
    sun: unit([0.62, 0.42, -0.66]),
    horizon: [1.0, 0.68, 0.52], midsky: [0.78, 0.64, 0.74], zenith: [0.30, 0.36, 0.62],
    ambientLow: [0.40, 0.32, 0.34], ambientHigh: [0.56, 0.56, 0.74], sunlight: [0.96, 0.62, 0.40], shade: [0.50, 0.44, 0.60],
    glow: [0.30, 0.14, 0.02], halo: [0.34, 0.20, 0.06], disc: [1.0, 0.86, 0.62], discSize: 0.9991,
    cloudLit: [1.0, 0.72, 0.62], cloudDark: [0.66, 0.52, 0.70], cloudCover: 0.6, mountain: [0.58, 0.44, 0.62],
    fog: 1350, stars: 0, mist: [0.96, 0.82, 0.80], tint: [1.02, 0.94, 0.94],
  },
  // Raid 3: a storm coming, all pewter with a yellow edge.
  storm: {
    sun: unit([0.5, 0.66, -0.55]),
    horizon: [0.74, 0.70, 0.52], midsky: [0.46, 0.50, 0.54], zenith: [0.22, 0.26, 0.34],
    ambientLow: [0.36, 0.36, 0.32], ambientHigh: [0.58, 0.62, 0.66], sunlight: [0.56, 0.54, 0.42], shade: [0.56, 0.56, 0.62],
    glow: [0.14, 0.11, 0.0], halo: [0.1, 0.08, 0.02], disc: [0.95, 0.93, 0.74], discSize: 0.9996,
    cloudLit: [0.60, 0.62, 0.62], cloudDark: [0.24, 0.27, 0.34], cloudCover: 0.36, mountain: [0.34, 0.38, 0.44],
    fog: 1250, stars: 0, mist: [0.70, 0.72, 0.72], tint: [0.76, 0.78, 0.8],
  },
  // Raid 5: high summer, noon, washing weather.
  noon: {
    sun: unit([0.42, 0.80, -0.42]),
    horizon: [0.80, 0.89, 0.93], midsky: [0.42, 0.66, 0.90], zenith: [0.14, 0.36, 0.72],
    ambientLow: [0.38, 0.40, 0.34], ambientHigh: [0.60, 0.70, 0.80], sunlight: [0.84, 0.78, 0.58], shade: [0.42, 0.46, 0.58],
    glow: [0.10, 0.09, 0.03], halo: [0.24, 0.22, 0.14], disc: [1.0, 1.0, 0.92], discSize: 0.9995,
    cloudLit: [1.0, 1.0, 0.98], cloudDark: [0.74, 0.80, 0.88], cloudCover: 0.57, mountain: [0.48, 0.60, 0.74],
    fog: 1700, stars: 0, mist: [0.96, 0.97, 0.98], tint: [1.04, 1.04, 1.02],
  },
  // Raid 6: late on a harvest evening, everything gold, long shadows.
  gold: {
    sun: unit([0.66, 0.36, -0.66]),
    horizon: [1.0, 0.78, 0.40], midsky: [0.90, 0.66, 0.50], zenith: [0.36, 0.40, 0.60],
    ambientLow: [0.44, 0.32, 0.24], ambientHigh: [0.62, 0.56, 0.58], sunlight: [1.04, 0.70, 0.30], shade: [0.48, 0.40, 0.56],
    glow: [0.30, 0.19, 0.02], halo: [0.38, 0.26, 0.06], disc: [1.0, 0.92, 0.62], discSize: 0.9989,
    cloudLit: [1.0, 0.80, 0.48], cloudDark: [0.74, 0.50, 0.50], cloudCover: 0.55, mountain: [0.66, 0.46, 0.44],
    fog: 1500, stars: 0, mist: [1.0, 0.88, 0.68], tint: [1.04, 0.96, 0.84],
  },
  // Raid 7: nobody is sure what time it is. The sky has gone the wrong colour.
  wrong: {
    sun: unit([0.52, 0.52, -0.62]),
    horizon: [0.68, 0.90, 0.46], midsky: [0.34, 0.44, 0.52], zenith: [0.24, 0.10, 0.36],
    ambientLow: [0.32, 0.30, 0.38], ambientHigh: [0.48, 0.56, 0.58], sunlight: [0.64, 0.78, 0.42], shade: [0.50, 0.42, 0.64],
    glow: [0.12, 0.20, 0.03], halo: [0.20, 0.34, 0.08], disc: [0.92, 1.0, 0.72], discSize: 0.9988,
    cloudLit: [0.72, 0.84, 0.56], cloudDark: [0.36, 0.24, 0.46], cloudCover: 0.48, mountain: [0.32, 0.28, 0.46],
    fog: 1700, stars: 0.5, mist: [0.78, 0.90, 0.70], tint: [0.86, 0.92, 0.84],
  },
  // Raid 4: night, by a big moon.
  moon: {
    sun: unit([0.55, 0.60, -0.58]),
    horizon: [0.16, 0.20, 0.34], midsky: [0.08, 0.11, 0.24], zenith: [0.03, 0.04, 0.12],
    ambientLow: [0.17, 0.18, 0.27], ambientHigh: [0.30, 0.36, 0.56], sunlight: [0.34, 0.42, 0.62], shade: [0.55, 0.55, 0.70],
    glow: [0.02, 0.03, 0.06], halo: [0.12, 0.14, 0.2], disc: [0.94, 0.96, 1.0], discSize: 0.9994,
    cloudLit: [0.24, 0.29, 0.44], cloudDark: [0.10, 0.12, 0.22], cloudCover: 0.62, mountain: [0.07, 0.08, 0.17],
    fog: 1500, stars: 1, mist: [0.34, 0.40, 0.58], tint: [0.4, 0.46, 0.66],
  },
};
