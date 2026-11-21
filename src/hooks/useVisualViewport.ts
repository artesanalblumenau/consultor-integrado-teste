import { CSSProperties, useEffect, useState } from 'react';

interface VisualViewportBox {
  height: number;
  offsetTop: number;
}

/**
 * Keeps full-screen mobile overlays aligned with the active visual viewport
 * (so virtual keyboards on iOS/Android shrink the modal cleanly instead of
 * hiding the pinned bottom composer or pushing the header off-screen).
 */
export function useVisualViewportLock(active: boolean): CSSProperties | undefined {
  const [box, setBox] = useState<VisualViewportBox | null>(null);

  useEffect(() => {
    if (!active || typeof window === 'undefined') {
      setBox(null);
      return;
    }

    // Lock background page scroll while modal is open
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const vv = window.visualViewport;
    if (!vv) {
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }

    const syncViewport = () => {
      const isMobileWidth = window.innerWidth < 640;
      if (!isMobileWidth) {
        setBox(null);
        return;
      }
      setBox({
        height: Math.round(vv.height),
        offsetTop: Math.max(0, Math.round(vv.offsetTop)),
      });
    };

    syncViewport();
    vv.addEventListener('resize', syncViewport);
    vv.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    return () => {
      document.body.style.overflow = prevOverflow;
      vv.removeEventListener('resize', syncViewport);
      vv.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
    };
  }, [active]);

  if (!box) return undefined;

  return {
    top: `${box.offsetTop}px`,
    height: `${box.height}px`,
    bottom: 'auto',
  };
}
