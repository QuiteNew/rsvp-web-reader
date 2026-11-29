/// <reference types="node" />
// The style sheet cannot import the palette, so this checks that the colours
// written in it are the ones in src/core/theme.ts, which are the desktop's.
import { describe, expect, test } from 'vitest';

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DARK_PALETTE, LIGHT_PALETTE, type Palette } from '../core/theme';

// The style sheet's variable and the palette key it stands for.
const SAME_AS = {
  '--paper': 'hearth_paper',
  '--ink': 'cocoa_ink',
  '--taupe': 'warm_taupe',
  '--mocha': 'warm_mocha',
  '--ember': 'ember_glow',
  '--ember-hover': 'ember_glow_hover',
  '--line': 'warm_line',
} as const;

const css = readFileSync(join(process.cwd(), 'src/ui/global.css'), 'utf8');

function block(start: string): string {
  const from = css.indexOf(start);
  expect(from).toBeGreaterThanOrEqual(0);
  return css.slice(from, css.indexOf('}', from));
}

function value(text: string, name: string): string | undefined {
  return new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6});`, 'u').exec(text)?.[1]?.toUpperCase();
}

describe('global.css', () => {
  test.each([
    [':root {', LIGHT_PALETTE],
    [":root[data-theme='dark'] {", DARK_PALETTE],
  ] as const)('%s has the colours of its palette', (start, palette: Palette) => {
    const text = block(start);
    for (const [name, key] of Object.entries(SAME_AS)) {
      expect(value(text, name), name).toBe(palette[key]?.toUpperCase());
    }
  });
});

// The relative brightness of a colour, from the formula in the accessibility
// guidelines (WCAG 2.2, "relative luminance").
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
}

function contrast(one: string, two: string): number {
  const [light, dark] = [luminance(one), luminance(two)].sort((a, b) => b - a);
  return ((light ?? 0) + 0.05) / ((dark ?? 0) + 0.05);
}

// Text, or a focus ring, on a colour, and the ratio it needs: 4.5 to 1 for
// text and 3 to 1 for a focus ring, the guidelines' level AA. Hover is here
// too, which an automated check of the page never sees.
const READABLE = [
  ['--ink', '--ember-button', 4.5],
  ['--ink', '--ember-button-hover', 4.5],
  ['--on-blue', '--blue-button', 4.5],
  ['--on-blue', '--blue-button-hover', 4.5],
  ['--ink', '--taupe', 4.5],
  ['--ink', '--paper', 4.5],
  ['--ink', '--text-box', 3],
] as const;

describe('text on colour reads at the ratio the guidelines ask for', () => {
  test.each([
    [':root {', 'Light'],
    [":root[data-theme='dark'] {", 'Dark'],
  ] as const)('%s (%s)', (start, theme) => {
    const own = block(start);
    const light = block(':root {');
    // Dark sets only what differs, so a name it leaves out comes from Light.
    const colour = (name: string) => value(own, name) ?? value(light, name) ?? '';
    for (const [text, background, needed] of READABLE) {
      const ratio = contrast(colour(text), colour(background));
      expect(ratio, `${theme}: ${text} on ${background}`).toBeGreaterThanOrEqual(needed);
    }
  });
});
