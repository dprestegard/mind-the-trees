// Sliders for choosing the look and tuning the feel. Kept in the browser.

const LINES = [200, 240, 296, 360, 450, 540, 720];
const SHADES = [6, 9, 13, 20, 32, 64, 256];

export const DEFAULTS = {
  lines: 720, shades: 32, dither: 1, planeDither: 0.12, haze: 1,
  speed: 1, agility: 1, bumps: 1, camera: 1, mouse: 1, invert: false,
  volume: 0.8, muted: false, film: true,
};

export const PRESETS = {
  'Mind the Trees': { lines: 720, shades: 32, dither: 1, planeDither: 0.12, haze: 1 },
  'Like Dacha': { lines: 296, shades: 13, dither: 1, planeDither: 1, haze: 1 },
  'Clean': { lines: 720, shades: 256, dither: 0, planeDither: 0, haze: 1 },
};

const percent = (v) => `${Math.round(v * 100)}%`;
const steps = (list) => ({ min: 0, max: list.length - 1, step: 1, to: (v) => list.indexOf(v), from: (i) => list[i] });
const scale = (min, max, step = 0.05) => ({ min, max, step, to: (v) => v, from: (v) => v, show: percent });

const GROUPS = {
  'The look': {
    lines: ['Picture lines', steps(LINES)],
    shades: ['Shades per colour', steps(SHADES)],
    dither: ['Dither', scale(0, 2)],
    planeDither: ['Dither on aircraft', scale(0, 1, 0.02)],
    haze: ['Haze', scale(0.5, 1.8)],
  },
  'The feel': {
    speed: ['Speed', scale(0.7, 1.4)],
    agility: ['Turning', scale(0.6, 1.6)],
    bumps: ['Rough air', scale(0, 2)],
    camera: ['Camera distance', scale(0.6, 1.7)],
    mouse: ['Mouse sensitivity', scale(0.4, 2)],
  },
  Sound: { volume: ['Volume', scale(0, 1)] },
};

const KEY = 'mind-the-trees';

export function loadSettings() {
  const saved = {};
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === typeof DEFAULTS[k]) saved[k] = v;
    }
  } catch { /* a private window: nothing to remember */ }
  return { ...DEFAULTS, ...saved };
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch { /* nothing to be done */ }
}

export function createPanel(root, settings, changed) {
  const inputs = {};
  const readouts = {};

  const show = () => {
    for (const group of Object.values(GROUPS)) {
      for (const [key, [, range]] of Object.entries(group)) {
        inputs[key].value = range.to(settings[key]);
        readouts[key].textContent = (range.show || String)(settings[key]);
      }
    }
    invert.checked = settings.invert;
  };
  const commit = () => {
    saveSettings(settings);
    changed(settings);
    show();
  };

  for (const [title, group] of Object.entries(GROUPS)) {
    const set = document.createElement('fieldset');
    set.innerHTML = `<legend>${title}</legend>`;
    for (const [key, [label, range]] of Object.entries(group)) {
      const row = document.createElement('label');
      row.innerHTML = `<span>${label}</span><input type="range" min="${range.min}" max="${range.max}" step="${range.step}"><output></output>`;
      inputs[key] = row.querySelector('input');
      readouts[key] = row.querySelector('output');
      inputs[key].id = `set-${key}`;
      inputs[key].addEventListener('input', () => {
        settings[key] = range.from(Number(inputs[key].value));
        commit();
      });
      set.append(row);
    }
    root.append(set);
  }

  const look = root.querySelector('fieldset');
  const presets = document.createElement('div');
  presets.className = 'presets';
  for (const [name, values] of Object.entries(PRESETS)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.addEventListener('click', () => {
      Object.assign(settings, values);
      commit();
    });
    presets.append(b);
  }
  look.append(presets);

  const row = document.createElement('label');
  row.className = 'check';
  row.innerHTML = '<input type="checkbox"><span>Invert mouse up and down</span>';
  const invert = row.querySelector('input');
  invert.addEventListener('change', () => {
    settings.invert = invert.checked;
    commit();
  });
  root.querySelectorAll('fieldset')[1].append(row);

  const reset = document.createElement('button');
  reset.type = 'button';
  reset.textContent = 'Put everything back';
  reset.addEventListener('click', () => {
    Object.assign(settings, DEFAULTS);
    commit();
  });
  root.append(reset);

  show();
  return { refresh: show };
}
