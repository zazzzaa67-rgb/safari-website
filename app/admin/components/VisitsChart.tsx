export function VisitsChart({ data }: { data: { label: string; value: number }[] }) {
  const width = 720;
  const height = 240;
  const padding = { top: 20, right: 20, bottom: 35, left: 25 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maxValue = Math.max(1, ...data.map((item) => item.value));
  const points = data.map((item, index) => ({
    x: padding.left + (data.length < 2 ? 0 : (plotWidth * index) / (data.length - 1)),
    y: padding.top + plotHeight - (item.value / maxValue) * plotHeight,
    ...item,
  }));
  const line = points.map(({ x, y }) => `${x},${y}`).join(" ");
  const area = `${padding.left},${height - padding.bottom} ${line} ${width - padding.right},${height - padding.bottom}`;

  return <div className="workspace-chart-wrap"><svg className="workspace-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="مخطط زيارات الموقع خلال آخر أربعة عشر يومًا">
    {[0, 1, 2, 3].map((lineIndex) => { const y = padding.top + (plotHeight * lineIndex) / 3; return <g key={lineIndex}><line x1={padding.left} x2={width - padding.right} y1={y} y2={y} className="workspace-chart-gridline" /><text x={width - padding.right} y={y - 5} className="workspace-chart-axis">{Math.round(maxValue * (1 - lineIndex / 3))}</text></g>; })}
    <polygon points={area} className="workspace-chart-area" />
    <polyline points={line} className="workspace-chart-line" />
    {points.map((point, index) => <g key={`${point.label}-${index}`}><circle cx={point.x} cy={point.y} r="4" className="workspace-chart-dot"><title>{point.label}: {point.value}</title></circle>{index % 2 === 0 && <text x={point.x} y={height - 8} textAnchor="middle" className="workspace-chart-label">{point.label}</text>}</g>)}
  </svg></div>;
}
