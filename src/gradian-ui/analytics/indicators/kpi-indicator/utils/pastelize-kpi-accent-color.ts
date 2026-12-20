/**
 * Soften a KPI accent for the card start rail — mix toward white for a pastel wash
 * while keeping the original hue (value text can stay full-strength).
 */
export function pastelizeKpiAccentColor(color: string, whiteMix = 0.55): string {
  const raw = color.trim();
  let r = 59;
  let g = 130;
  let b = 246;

  const hexBody = raw.startsWith('#') ? raw.slice(1) : raw;
  if (/^[0-9a-fA-F]{6}$/.test(hexBody)) {
    r = parseInt(hexBody.slice(0, 2), 16);
    g = parseInt(hexBody.slice(2, 4), 16);
    b = parseInt(hexBody.slice(4, 6), 16);
  } else if (/^[0-9a-fA-F]{3}$/.test(hexBody)) {
    r = parseInt(hexBody[0] + hexBody[0], 16);
    g = parseInt(hexBody[1] + hexBody[1], 16);
    b = parseInt(hexBody[2] + hexBody[2], 16);
  } else {
    const rgb = raw.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
    if (rgb) {
      r = Number(rgb[1]);
      g = Number(rgb[2]);
      b = Number(rgb[3]);
    } else {
      return color;
    }
  }

  const mix = (channel: number) => Math.round(channel + (255 - channel) * whiteMix);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}
