const Y = '#f7d44c', C = '#4fd8f5', G = '#5fd46a', B = '#4a90e2', P = '#b184ff';
// Original line icons, coloured per category
const paths = {
  JavaScript: [Y, 'M9 4C6 4 7 10 4 12c3 2 2 8 5 8M15 4c3 0 2 6 5 8-3 2-2 8-5 8'],
  React: [C, 'M3 4h18v5H3zM3 13h8v7H3zM15 13h6v7h-6z'],
  Backend: [G, 'M3 4h18v16H3zM7 9l3 3-3 3M13 15h4'],
  Python: [B, 'M4 5h10M8 10h12', Y, 'M8 15h9M4 20h10'],
  DSA: [P, 'M12 3v5M12 8l-6 8M12 8l6 8M10 4h4M4 17h4v4H4zM16 17h4v4h-4z'],
  trophy: ['currentColor', 'M7 4h10v5a5 5 0 01-10 0zM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 14v5M8 20h8'],
  timer: ['currentColor', 'M12 6a8 8 0 100 16 8 8 0 000-16zM12 10v4l3 2M9 2h6'],
  book: ['currentColor', 'M4 4h7v16H4zM13 4h7v16h-7z'],
  fire: ['#ff9b45', 'M12 3c1 5 7 6 7 12a7 7 0 01-14 0c0-3 2-5 3-6 0 3 2 4 3 4 2-3-1-6 1-10z'],
  sound: ['currentColor', 'M4 9h4l5-4v14l-5-4H4zM17 8c2 2 2 6 0 8'],
  mute: ['currentColor', 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6'],
  menu: ['currentColor', 'M4 6h16M4 12h16M4 18h16'],
  shield: ['currentColor', 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z'],
  lock: ['currentColor', 'M6 11h12v9H6zM8 11V8a4 4 0 018 0v3'],
  up: ['currentColor', 'M12 20V5M5 11l7-7 7 7'],
};

export function Icon({ name, className = '' }) {
  const parts = paths[name] || paths.book;
  return (
    <svg className={`svg ${className}`} viewBox="0 0 24 24" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {parts.map((d, i) => (i % 2 ? <path key={i} d={d} stroke={parts[i - 1]} /> : null))}
    </svg>
  );
}
