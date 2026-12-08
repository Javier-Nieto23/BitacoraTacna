const PAGE_WIDTH = 595;
const PAGE_HEIGHT = 842;

const normalizeText = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^\x20-\x7E]/g, '_')
  .replace(/([\\()])/g, '\\$1');

const rgb = (hex) => {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16) / 255,
    parseInt(value.slice(2, 4), 16) / 255,
    parseInt(value.slice(4, 6), 16) / 255,
  ].map((channel) => channel.toFixed(3)).join(' ');
};

const text = (x, y, value, size = 10, color = '#334155', bold = false) => {
  const font = bold ? 'F2' : 'F1';
  return `BT /${font} ${size} Tf ${rgb(color)} rg 1 0 0 1 ${x} ${PAGE_HEIGHT - y} Tm (${normalizeText(value)}) Tj ET`;
};

const rectangle = (x, y, width, height, fill, radius = 0) => {
  if (radius <= 0) {
    return `${rgb(fill)} rg ${x} ${PAGE_HEIGHT - y - height} ${width} ${height} re f`;
  }

  const top = PAGE_HEIGHT - y;
  const right = x + width;
  const bottom = PAGE_HEIGHT - y - height;
  const left = x;
  const k = radius * 0.5522848;

  return [
    `${rgb(fill)} rg`,
    `${left + radius} ${bottom} m`,
    `${right - radius} ${bottom} l`,
    `${right - radius + k} ${bottom} ${right} ${bottom + radius - k} ${right} ${bottom + radius} c`,
    `${right} ${top - radius} l`,
    `${right} ${top - radius + k} ${right - radius + k} ${top} ${right - radius} ${top} c`,
    `${left + radius} ${top} l`,
    `${left + radius - k} ${top} ${left} ${top - radius + k} ${left} ${top - radius} c`,
    `${left} ${bottom + radius} l`,
    `${left} ${bottom + radius - k} ${left + radius - k} ${bottom} ${left + radius} ${bottom} c`,
    'f',
  ].join('\n');
};

const line = (x1, y1, x2, y2, color = '#CBD5E1') =>
  `${rgb(color)} RG 0.8 w ${x1} ${PAGE_HEIGHT - y1} m ${x2} ${PAGE_HEIGHT - y2} l S`;

const abbreviateLabel = (value, maxLength = 9) => {
  const label = normalizeText(value).replaceAll('\\', '').trim();
  if (label.length <= maxLength) return label;
  return `${label.slice(0, Math.max(1, maxLength - 1))}.`;
};

const formatChartValue = (value) => {
  const number = Number(value) || 0;
  const absolute = Math.abs(number);

  if (absolute >= 1000000) {
    return `${(number / 1000000).toFixed(absolute >= 10000000 ? 0 : 1).replace('.0', '')}M`;
  }
  if (absolute >= 1000) {
    return `${(number / 1000).toFixed(absolute >= 10000 ? 0 : 1).replace('.0', '')}k`;
  }

  return Number.isInteger(number) ? String(number) : number.toFixed(1).replace('.0', '');
};

const drawBarChart = (items, x, y, width, height, color) => {
  const visibleItems = items.slice(0, 7);
  const commands = [];
  const values = visibleItems.map((item) => Number(item.value) || 0);
  const max = Math.max(...values, 1);
  const axisWidth = 36;
  const plotX = x + axisWidth;
  const plotWidth = width - axisWidth - 4;
  const valueBandTop = y + 4;
  const chartTop = y + 33;
  const baseline = y + height - 31;
  const chartHeight = baseline - chartTop;
  const slotWidth = visibleItems.length ? plotWidth / visibleItems.length : plotWidth;
  const barWidth = Math.min(25, Math.max(9, slotWidth * 0.38));

  [0, 0.5, 1].forEach((step) => {
    const guideY = baseline - chartHeight * step;
    commands.push(line(plotX, guideY, plotX + plotWidth, guideY, '#E2E8F0'));
    commands.push(text(
      x,
      guideY - 2,
      formatChartValue(max * step),
      5.5,
      '#94A3B8'
    ));
  });

  visibleItems.forEach((item, index) => {
    const actualValue = Number(item.value) || 0;
    const barHeight = actualValue > 0
      ? Math.max(3, (actualValue / max) * chartHeight)
      : 0;
    const centerX = plotX + slotWidth * (index + 0.5);
    const barX = centerX - barWidth / 2;
    const barY = baseline - barHeight;
    const formattedValue = formatChartValue(actualValue);
    const valueLabelWidth = Math.max(24, Math.min(slotWidth - 2, formattedValue.length * 3.5 + 8));
    const valueX = centerX - valueLabelWidth / 2;

    if (actualValue > 0) {
      commands.push(rectangle(barX, barY, barWidth, barHeight, color, 4));
      commands.push(rectangle(valueX, valueBandTop, valueLabelWidth, 16, '#FFFFFF', 5));
      commands.push(line(valueX + valueLabelWidth / 2, valueBandTop + 16, valueX + valueLabelWidth / 2, barY - 2, '#CBD5E1'));
      commands.push(text(
        centerX - formattedValue.length * 1.85,
        valueBandTop + 11.5,
        formattedValue,
        formattedValue.length >= 5 ? 5.5 : 6.5,
        '#0F172A',
        true
      ));
    }

    commands.push(text(
      centerX - abbreviateLabel(item.label, 7).length * 2,
      baseline + 18,
      abbreviateLabel(item.label, 7),
      6.5,
      '#64748B'
    ));
  });

  if (visibleItems.length === 0) {
    commands.push(text(x + width / 2 - 33, y + height / 2, 'Sin datos disponibles', 8, '#94A3B8'));
  }

  return commands.join('\n');
};

const drawRanking = (items, x, y, width) => {
  const commands = [];
  const max = Math.max(...items.map((item) => Number(item.displayValue) || 0), 1);

  items.slice(0, 6).forEach((item, index) => {
    const rowY = y + index * 30;
    const value = Number(item.displayValue) || 0;
    commands.push(text(x, rowY, abbreviateLabel(item.label, 15), 8, '#334155', true));
    commands.push(rectangle(x + 98, rowY - 10, width - 135, 10, '#E2E8F0', 4));
    commands.push(rectangle(
      x + 98,
      rowY - 10,
      Math.max(2, (width - 135) * (value / max)),
      10,
      '#EF4444',
      4
    ));
    commands.push(text(x + width - 34, rowY, formatChartValue(value), 7, '#0F172A', true));
  });

  return commands.join('\n');
};

const buildPdf = (content) => {
  const encoder = new TextEncoder();
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${encoder.encode(content).length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(encoder.encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = encoder.encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
};

export const downloadDashboardReport = (statistics, pendingRequests) => {
  const commands = [
    rectangle(0, 0, PAGE_WIDTH, 92, '#2B2358'),
    text(34, 42, 'Reporte general de Bitacora', 24, '#FFFFFF', true),
    text(34, 67, `Generado: ${new Date().toLocaleString('es-MX')}`, 10, '#DDD6FE'),
    text(34, 117, 'Resumen operativo', 15, '#1E293B', true),
  ];

  const summary = [
    ['Solicitudes totales', statistics.total_requests],
    ['Vehiculos en uso', statistics.active_vehicles],
    ['Solicitudes pendientes', pendingRequests.length],
  ];

  summary.forEach(([label, value], index) => {
    const x = 34 + index * 180;
    commands.push(rectangle(x, 135, 165, 72, '#EEF2FF', 10));
    commands.push(text(x + 14, 158, label, 8, '#64748B', true));
    commands.push(text(x + 14, 188, value, 22, '#312E81', true));
  });

  const charts = [
    {
      title: 'Solicitudes por dia',
      subtitle: 'Ultimos 7 dias',
      data: statistics.requests_per_day,
      color: '#4F46E5',
      x: 34,
      y: 220,
    },
    {
      title: 'Solicitudes por vehiculo',
      subtitle: 'Total historico',
      data: statistics.vehicle_usage_frequency,
      color: '#22C55E',
      x: 308,
      y: 220,
    },
    {
      title: 'Kilometraje promedio',
      subtitle: 'Recorrido mensual en km',
      data: statistics.average_mileage,
      color: '#F59E0B',
      x: 34,
      y: 465,
    },
  ];

  charts.forEach((chart) => {
    commands.push(rectangle(chart.x, chart.y, 253, 235, '#F8FAFC', 12));
    commands.push(text(chart.x + 15, chart.y + 25, chart.title, 12, '#0F172A', true));
    commands.push(text(chart.x + 15, chart.y + 43, chart.subtitle, 8, '#64748B'));
    commands.push(drawBarChart(
      chart.data,
      chart.x + 15,
      chart.y + 62,
      223,
      158,
      chart.color
    ));
  });

  commands.push(rectangle(308, 465, 253, 235, '#F8FAFC', 12));
  commands.push(text(323, 490, 'Uso por usuario', 12, '#0F172A', true));
  commands.push(text(323, 508, 'Cantidad de solicitudes', 8, '#64748B'));
  commands.push(drawRanking(statistics.usage_by_user, 323, 542, 223));

  commands.push(line(34, 750, 561, 750));
  commands.push(text(34, 774, 'Bitacora de Vehiculos', 9, '#64748B', true));
  commands.push(text(386, 774, 'Fuente: datos actuales del sistema', 8, '#94A3B8'));

  const blob = buildPdf(commands.join('\n'));
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `reporte-general-${new Date().toISOString().slice(0, 10)}.pdf`;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 60000);
};
