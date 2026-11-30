"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export default function HeroSwap({ room, live, labels, delay = 3000 }: { room: ReactNode; live: ReactNode | null; labels: [string, string]; delay?: number }) {
  const hasLive = live !== null;
  const [showLive, setShowLive] = useState(false);
  const [touched, setTouched] = useState(false);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (!hasLive) {
      setShowLive(false);
      return;
    }
    if (touched) return;
    const id = setTimeout(() => setShowLive(true), delay);
    return () => clearTimeout(id);
  }, [hasLive, touched, delay]);

  const frame = <div aria-hidden className="col-start-1 row-start-1 aspect-[16/10]" />;

  if (!hasLive) {
    return (
      <div className="mt-4 grid [&>*>*]:h-full">
        {frame}
        <div className="col-start-1 row-start-1">{room}</div>
      </div>
    );
  }

  const pick = (v: boolean) => {
    setTouched(true);
    setShowLive(v);
  };
  const face = (active: boolean, side: "left" | "right") =>
    `col-start-1 row-start-1 transition-all duration-700 ease-out motion-reduce:transition-none ${
      active ? "translate-x-0 scale-100 opacity-100" : `pointer-events-none scale-[0.97] opacity-0 ${side === "left" ? "-translate-x-5" : "translate-x-5"}`
    }`;

  return (
    <div
      className="relative mt-4"
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        const x0 = touchX.current;
        touchX.current = null;
        if (x0 == null) return;
        const dx = e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 40) pick(dx < 0);
      }}
    >
      <div className="grid [&>*>*]:h-full" onClick={() => pick(!showLive)}>
        {frame}
        <div className={face(!showLive, "left")} aria-hidden={showLive}>{room}</div>
        <div className={face(showLive, "right")} aria-hidden={!showLive}>{live}</div>
      </div>
      <div className="absolute right-4 top-4 z-10 flex gap-1.5">
        {[false, true].map((v, i) => (
          <button
            key={i}
            type="button"
            aria-label={labels[i]}
            aria-pressed={showLive === v}
            onClick={() => pick(v)}
            className={`h-1.5 rounded-full shadow-sm transition-all duration-300 ${showLive === v ? "w-5 bg-[#fff]" : "w-1.5 bg-[#fff]/45"}`}
          />
        ))}
      </div>
    </div>
  );
}
