import formulas from '../data/tum-math.json';

// Computer Modern outlines keep the same spacing offline. Keep the underlying
// MathML available for assistive technology and copying.
export default function Formula({ name, label, children }) {
  const { width, path } = formulas[name];
  return (
    <span className="tum-math">
      <span className="visually-hidden">
        <math aria-label={label}>{children}</math>
      </span>
      <svg
        aria-hidden="true"
        width={`${width / 100}em`}
        height="1.1em"
        viewBox={`0 -80 ${width} 110`}
        fill="currentColor"
      >
        <path d={path} />
      </svg>
    </span>
  );
}
