export function BarChart({ data, color = '#4f46e5' }) {
  const max = Math.max(...data.map((item) => item.value), 1);

  return (
    <svg viewBox="0 0 330 170" className="chart-svg" preserveAspectRatio="none" aria-label="Gráfico de barras">
      {data.map((item, index) => {
        const barHeight = (item.value / max) * 110;
        const x = 24 + index * 46;
        const y = 135 - barHeight;

        return (
          <g key={`${item.label}-${index}`}>
            <rect x={x} y={y} width={24} height={barHeight} rx={8} fill={color} opacity="0.9" />
            <text x={x + 12} y="160" textAnchor="middle" fill="#475569" fontSize="10">{item.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

export function LineChart({ data, color = '#22c55e' }) {
  const max = Math.max(...data.map((item) => item.value), 1);
  const points = data
    .map((item, index) => {
      const x = 18 + index * 48;
      const y = 118 - (item.value / max) * 80;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 330 170" className="chart-svg" preserveAspectRatio="none" aria-label="Gráfico de líneas">
      <polyline fill="none" stroke={color} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" points={points} />
      {data.map((item, index) => {
        const x = 18 + index * 48;
        const y = 118 - (item.value / max) * 80;
        return <circle key={`${item.label}-${index}`} cx={x} cy={y} r="5" fill={color} />;
      })}
    </svg>
  );
}

export function ProgressChart({ data, color = '#f59e0b' }) {
  return (
    <div className="progress-chart">
      {data.map((item) => (
        <div key={item.label} className="progress-row">
          <span>{item.label}</span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${item.value}%`, background: color }} />
          </div>
          <strong>{item.value}%</strong>
        </div>
      ))}
    </div>
  );
}
