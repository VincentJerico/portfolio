import { qaAreas } from '@/content';

/** What every BossLabs build is tested for, in large words that light up along the scroll. */
export function Areas() {
  return (
    <ul className="areas" aria-label="What I test">
      {qaAreas.map((area) => (
        <li key={area} className="area">
          {area}
        </li>
      ))}
    </ul>
  );
}
