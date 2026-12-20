import { useId, useLayoutEffect, useRef, useState } from 'react';

// Presentational slide shell shared by the IMPersona walkthrough (in a dialog)
// and the recipe slides (inline in the post). Controlled: the parent owns the
// index, so each host decides how keyboard navigation reaches it.
//
// nav="segmented" (the Temporal User Models demos): an iOS-style segmented
// control names every slide up top, its thumb sliding to the one picked; slides
// come in from the side they're on, and a swipe on a phone moves one over.
// Slides then take `short` (the segment's label) and `icon`.

function Segments({ slides, index, onIndexChange, label, ids }) {
  const bar = useRef(null);
  const [thumb, setThumb] = useState(null);
  // The thumb sits under the picked segment, measured, so it follows any width.
  useLayoutEffect(() => {
    const el = bar.current;
    if (!el) return undefined;
    const place = () => {
      const b = el.querySelectorAll('.pw-seg-btn')[index];
      if (!b) return;
      setThumb((t) => (t && t.x === b.offsetLeft && t.w === b.offsetWidth ? t : { x: b.offsetLeft, w: b.offsetWidth }));
    };
    place();
    // Narrow, the segments size to their labels, so watch each one as well as the track.
    const observer = new ResizeObserver(place);
    observer.observe(el);
    el.querySelectorAll('.pw-seg-btn').forEach((b) => observer.observe(b));
    return () => observer.disconnect();
  }, [index]);

  return (
    <div className="pw-seg" ref={bar} role="tablist" aria-label={label}>
      {thumb && (
        <span
          className="pw-seg-thumb"
          style={{ width: thumb.w, transform: `translateX(${thumb.x}px)` }}
          aria-hidden="true"
        />
      )}
      {slides.map((s, j) => (
        <button
          key={s.title}
          type="button"
          role="tab"
          id={`${ids}-tab-${j}`}
          aria-selected={j === index}
          aria-controls={`${ids}-panel`}
          aria-label={s.title}
          title={s.title}
          className="pw-seg-btn"
          onClick={() => onIndexChange(j)}
        >
          {s.icon}
          <span className="pw-seg-label">{s.short ?? s.title}</span>
        </button>
      ))}
    </div>
  );
}

// A horizontal swipe on a phone, unless it began on something that scrolls sideways itself.
function scrollsSideways(node, stop) {
  for (let n = node; n && n !== stop; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 1) {
      const o = getComputedStyle(n).overflowX;
      if (o === 'auto' || o === 'scroll') return true;
    }
  }
  return false;
}

function SlideDeck({
  slides,
  index,
  onIndexChange,
  kicker,
  onClose,
  finalAction,
  titleId,
  nav = 'buttons',
}) {
  const slide = slides[index];
  const Body = slide.Body;
  const last = index === slides.length - 1;
  const ids = useId();
  const segmented = nav === 'segmented';
  // Which side the slide comes in from: kept until the index changes again, so a re-render never cuts it short.
  const moved = useRef({ index, dir: '' });
  if (moved.current.index !== index) {
    moved.current = { index, dir: index > moved.current.index ? ' pw-slide-fwd' : ' pw-slide-back' };
  }
  const touch = useRef(null);

  if (segmented) {
    return (
      <>
        <header className="pw-head pw-head-seg">
          <Segments slides={slides} index={index} onIndexChange={onIndexChange} label={kicker} ids={ids} />
        </header>

        <div
          className={`pw-slide${moved.current.dir}`}
          key={index}
          role="tabpanel"
          id={`${ids}-panel`}
          aria-labelledby={`${ids}-tab-${index}`}
          onTouchStart={(e) => {
            const t = e.touches[0];
            touch.current =
              e.touches.length === 1 && !scrollsSideways(e.target, e.currentTarget) ? { x: t.clientX, y: t.clientY } : null;
          }}
          onTouchEnd={(e) => {
            const s = touch.current;
            touch.current = null;
            if (!s) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - s.x;
            const dy = t.clientY - s.y;
            if (Math.abs(dx) < 60 || Math.abs(dx) < 2 * Math.abs(dy)) return;
            onIndexChange(dx < 0 ? Math.min(index + 1, slides.length - 1) : Math.max(index - 1, 0));
          }}
        >
          <h3 className="pw-title" id={titleId}>
            {slide.title}
          </h3>
          <Body />
          {slide.caption && <p className="pw-caption">{slide.caption}</p>}
        </div>
      </>
    );
  }

  return (
    <>
      <header className="pw-head">
        <span className="pw-kicker">
          {kicker} · {index + 1} / {slides.length}
        </span>
        {onClose && (
          <button
            type="button"
            className="pw-close"
            aria-label="Close"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </header>

      {/* keyed so each slide's animations restart when it is shown */}
      <div className="pw-slide" key={index}>
        <h3 className="pw-title" id={titleId}>
          {slide.title}
        </h3>
        <Body />
        {slide.caption && <p className="pw-caption">{slide.caption}</p>}
      </div>

      <footer className="pw-foot">
        <button
          type="button"
          className="pw-nav"
          onClick={() => onIndexChange(Math.max(index - 1, 0))}
          disabled={index === 0}
        >
          ← Back
        </button>
        <div className="pw-dots">
          {slides.map((s, j) => (
            <button
              key={s.title}
              type="button"
              className={`pw-dot${j === index ? ' pw-dot-on' : ''}`}
              aria-label={`Slide ${j + 1}`}
              aria-current={j === index}
              onClick={() => onIndexChange(j)}
            />
          ))}
        </div>
        {last && finalAction ? (
          finalAction
        ) : (
          <button
            type="button"
            className="pw-nav pw-nav-primary"
            onClick={() => onIndexChange(Math.min(index + 1, slides.length - 1))}
            disabled={last}
          >
            Next →
          </button>
        )}
      </footer>
    </>
  );
}

export default SlideDeck;
