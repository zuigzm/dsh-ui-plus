// Win32 使用物理像素。位置相对显示器工作区保存，避免任务栏和负坐标造成偏移。
export function validBounds(value) {
  return value && ['x', 'y', 'width', 'height'].every(key => Number.isSafeInteger(value[key]))
    && value.width >= 520 && value.height >= 600 && value.width <= 65536 && value.height <= 65536
    && Math.abs(value.x) <= 1000000 && Math.abs(value.y) <= 1000000
    && typeof value.maximized === 'boolean';
}

export function screenFor(rect, screens) {
  let best = screens.find(s => s.primary) || screens[0];
  let area = 0;
  for (const s of screens) {
    const w = Math.min(rect.x + rect.width, s.x + s.width) - Math.max(rect.x, s.x);
    const h = Math.min(rect.y + rect.height, s.y + s.height) - Math.max(rect.y, s.y);
    if (w > 0 && h > 0 && w * h > area) {
      best = s;
      area = w * h;
    }
  }
  return best;
}

export function restoreBounds(saved, current, screens, options, reset = false) {
  if (!screens.length || !validBounds(current) || (!reset && !validBounds(saved))) return null;
  const here = screenFor(current, screens);
  const previous = saved?.screen;
  const useDisplay = !reset && options.display;
  const target = !useDisplay ? here : previous?.id
    ? screens.find(s => s.id === previous.id) || screens.find(s => s.primary) || here
    : screenFor(saved, screens);
  const ratio = target.dpi / (Number.isInteger(previous?.dpi) && previous.dpi >= 48 && previous.dpi <= 960 ? previous.dpi : target.dpi);
  const clamp = (value, min, max) => Math.min(max, Math.max(min, Math.round(value)));
  const width = clamp(reset ? 1280 * target.dpi / 96 : options.size ? saved.width * ratio : current.width,
    520 * target.dpi / 96, target.width);
  const height = clamp(reset ? 820 * target.dpi / 96 : options.size ? saved.height * ratio : current.height,
    600 * target.dpi / 96, target.height);
  const position = (axis, size) => {
    const start = target[axis];
    const room = target[axis === 'x' ? 'width' : 'height'] - size;
    let offset = current[axis] - here[axis];
    if (reset || (options.position && useDisplay && previous?.id && previous.id !== target.id)) offset = room / 2;
    else if (options.position) {
      offset = Number.isSafeInteger(previous?.[axis]) ? (saved[axis] - previous[axis]) * ratio : saved[axis] - start;
    }
    return start + clamp(offset, 0, room);
  };
  return {
    x: position('x', width), y: position('y', height), width, height,
    maximized: reset ? false : options.maximized ? saved.maximized : current.maximized,
  };
}
