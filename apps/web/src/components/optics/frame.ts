// CSS pixels. The shader, fallback image and hit tests share this camera.
export function framing(w: number, h: number, iw: number, ih: number, progress: number) {
  const stacked = w < 960 && h > w;
  const width = Math.min(w * (stacked ? .92 : .61), h * (stacked ? .46 : .72) * iw / ih);
  const height = width * ih / iw;
  const cover = Math.max(w / iw, h / ih);
  // Center the aperture dynamically in the free band between top nav and headline.
  const start = stacked ? .46 : .398;
  return {
    cx: w / 2 + (stacked ? 0 : w * .16) * progress,
    cy: h * (start + ((stacked ? .62 : .54) - start) * progress),
    scale: cover + (width / iw - cover) * progress,
    width: w + (width - w) * progress,
    height: h + (height - h) * progress,
  };
}
