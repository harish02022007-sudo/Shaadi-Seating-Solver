import React, { useEffect, useState } from 'react';

export function AnimatedCounter({ value = 0, duration = 650, suffix = '', prefix = '' }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const end = Number(value) || 0;
    if (start === end) return undefined;

    const startTime = performance.now();
    let frame;

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(Math.round(start + (end - start) * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration]);

  return (
    <span className="tabular-nums">
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}
