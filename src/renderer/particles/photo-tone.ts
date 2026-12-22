// Stretch the foreground's tonal range, ignoring rare extreme pixels and the background.
export function photoTone(image: ImageData, foreground: number[]): Float32Array | undefined {
  if (!foreground.length) return undefined;
  const { data, width, height } = image;
  const histogram = new Uint32Array(256);
  const tone = new Float32Array(width * height);
  for (const index of foreground) {
    const offset = index * 4;
    const luma = 0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2];
    // A vivid red or blue has little luma, yet it must shine as much as it does to the eye.
    const shade = 0.4 * luma + 0.6 * Math.max(data[offset], data[offset + 1], data[offset + 2]);
    tone[index] = shade;
    histogram[Math.round(shade)]++;
  }

  function percentile(fraction: number): number {
    let count = 0;
    for (let shade = 0; shade < histogram.length; shade++) {
      count += histogram[shade];
      if (count >= foreground.length * fraction) return shade;
    }
    return 255;
  }

  const black = percentile(0.04);
  const white = percentile(0.95);
  if (white - black < 25) return undefined;
  const detail = new Float32Array(tone.length);
  for (const index of foreground) {
    const shade = tone[index];
    const x = index % width;
    const y = Math.floor(index / width);
    let sum = 0;
    let samples = 0;
    for (let row = Math.max(0, y - 2); row <= Math.min(height - 1, y + 2); row++) {
      for (let column = Math.max(0, x - 2); column <= Math.min(width - 1, x + 2); column++) {
        const nearby = row * width + column;
        if (data[nearby * 4 + 3] < 128) continue;
        sum += tone[nearby];
        samples++;
      }
    }
    // Reinforce fine contours such as glasses without sharpening the cutout's edge.
    const contrast = samples ? (shade - sum / samples) / (white - black) : 0;
    const base = (shade - black) / (white - black);
    detail[index] = Math.max(0, Math.min(1, base * 0.85 + contrast * 1.6));
  }
  return detail;
}
