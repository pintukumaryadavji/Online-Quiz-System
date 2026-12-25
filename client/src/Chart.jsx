import { Link } from 'react-router-dom';

export default function Chart({ data }) {
  return (
    <div className="card chart">
      {data.map((a) => (
        <Link key={a.id} to={`/result/${a.id}`} aria-label={`Score ${a.percentage}%`}>
          <span>{a.percentage}%</span>
          <i style={{ height: `${a.percentage * 0.85}%` }} />
        </Link>
      ))}
    </div>
  );
}
