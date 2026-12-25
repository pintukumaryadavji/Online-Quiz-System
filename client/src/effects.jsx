import { useEffect, useState } from 'react';
import { Icon } from './icons';

export default function Effects() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tilted;
    const move = (e) => {
      if (e.pointerType !== 'mouse') return;
      document.body.style.setProperty('--x', `${e.clientX}px`);
      document.body.style.setProperty('--y', `${e.clientY}px`);
      const card = e.target.closest('.grid > .card:not(form)');
      if (tilted && tilted !== card) tilted.style.transform = '';
      tilted = card;
      if (!card || still) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(700px) rotateX(${-y * 7}deg) rotateY(${x * 7}deg) translateY(-4px)`;
    };
    const ripple = (e) => {
      const button = e.target.closest('.btn');
      if (!button || still) return;
      const r = button.getBoundingClientRect();
      const dot = document.createElement('span');
      dot.className = 'ripple';
      dot.style.left = `${e.clientX - r.left}px`;
      dot.style.top = `${e.clientY - r.top}px`;
      button.append(dot);
      setTimeout(() => dot.remove(), 600);
    };
    const scroll = () => setScrolled(window.scrollY > 400);
    addEventListener('pointermove', move);
    addEventListener('pointerdown', ripple);
    addEventListener('scroll', scroll, { passive: true });
    return () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', ripple);
      removeEventListener('scroll', scroll);
    };
  }, []);
  return <>
    <div className="backdrop" aria-hidden="true"><i /><i /></div>
    {scrolled && <button className="btn top" aria-label="Back to top" onClick={() => scrollTo({ top: 0, behavior: 'smooth' })}><Icon name="up" /></button>}
  </>;
}
