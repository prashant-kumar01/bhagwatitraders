export function getLogConversionState(time, index = 0) {
  const length = 2.1;
  const sawX = -15.2;
  const x = -18.7 + (time * 0.9 + index * 4.3) % 8.6;
  const cut = Math.max(0, Math.min(1, (x + length / 2 - sawX) / length));
  return {
    length,
    sawX,
    logLength: length * (1 - cut),
    logX: x - cut * length / 2,
    boardLength: length * cut,
    boardX: x + (1 - cut) * length / 2,
  };
}

export function getFactoryStage(progress) {
  if (progress < 0.18) return 'conversion';
  if (progress < 0.36) return 'feed';
  if (progress < 0.54) return 'cutting';
  if (progress < 0.72) return 'press';
  if (progress < 0.88) return 'products';
  return 'overview';
}

export function getFactoryCameraSettings(view, aspect, overview) {
  const fov = aspect < 0.75 && overview ? 85 : aspect < 1 ? 55 : 44;
  const distance = Math.max(view.distance, view.halfWidth / (Math.tan(fov * Math.PI / 360) * aspect));
  return { fov, distance };
}
