import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { useTheme } from '../../context/ThemeContext';
import type { CurrencyCode } from '../../types/finsmart';
import { formatCurrency, type SevenDaySeriesPoint } from '../../lib/inventoryUtils';

interface SalesVsWastageChartProps {
  data: SevenDaySeriesPoint[];
  currency: CurrencyCode;
}

export function SalesVsWastageChart({ data, currency }: SalesVsWastageChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'bar'> | null>(null);
  const { resolvedTheme } = useTheme();

  const hasData = data.some((d) => d.salesAmount > 0 || d.wastageAmount > 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !hasData) {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
      return;
    }

    const isDark = resolvedTheme === 'dark';
    const goldColor = isDark ? '#D9AD56' : '#A87926';
    const dangerColor = isDark ? '#E16B6B' : '#C94F50';
    const gridColor = isDark ? 'rgba(165, 165, 172, 0.10)' : 'rgba(114, 119, 130, 0.14)';
    const labelColor = isDark ? '#A5A5AC' : '#727782';
    const tooltipBg = isDark ? '#222329' : '#FFFFFF';
    const tooltipText = isDark ? '#F5F5F5' : '#20232A';
    const tooltipBorder = isDark ? '#303138' : '#E3E6EB';

    const labels = data.map((d) => d.label);
    const salesValues = data.map((d) => d.salesAmount);
    const wastageValues = data.map((d) => d.wastageAmount);

    if (chartRef.current) {
      const chart = chartRef.current;
      chart.data.labels = labels;
      chart.data.datasets[0].data = salesValues;
      chart.data.datasets[0].backgroundColor = goldColor;
      chart.data.datasets[1].data = wastageValues;
      chart.data.datasets[1].backgroundColor = dangerColor;

      if (chart.options.scales?.x?.ticks) {
        chart.options.scales.x.ticks.color = labelColor;
      }
      if (chart.options.scales?.y?.ticks) {
        chart.options.scales.y.ticks.color = labelColor;
      }
      if (chart.options.scales?.y?.grid) {
        chart.options.scales.y.grid.color = gridColor;
      }
      if (chart.options.plugins?.legend?.labels) {
        chart.options.plugins.legend.labels.color = labelColor;
      }
      if (chart.options.plugins?.tooltip) {
        chart.options.plugins.tooltip.backgroundColor = tooltipBg;
        chart.options.plugins.tooltip.titleColor = tooltipText;
        chart.options.plugins.tooltip.bodyColor = tooltipText;
        chart.options.plugins.tooltip.borderColor = tooltipBorder;
      }

      chart.update('none');
      return;
    }

    chartRef.current = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Sales Revenue',
            data: salesValues,
            backgroundColor: goldColor,
            borderRadius: 4,
            barPercentage: 0.65,
            categoryPercentage: 0.72,
          },
          {
            label: 'Wastage Loss',
            data: wastageValues,
            backgroundColor: dangerColor,
            borderRadius: 4,
            barPercentage: 0.65,
            categoryPercentage: 0.72,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: labelColor,
              boxWidth: 10,
              boxHeight: 10,
              usePointStyle: true,
              pointStyle: 'rectRounded',
              font: { family: "'DM Sans', sans-serif", size: 12 },
            },
          },
          tooltip: {
            backgroundColor: tooltipBg,
            titleColor: tooltipText,
            bodyColor: tooltipText,
            borderColor: tooltipBorder,
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(Number(ctx.parsed.y || 0), currency)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: labelColor,
              font: { family: "'DM Sans', sans-serif", size: 11 },
            },
          },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: gridColor },
            ticks: {
              color: labelColor,
              font: { family: "'JetBrains Mono', monospace", size: 11 },
              callback: (value) => formatCurrency(Number(value), currency).replace(/\.00$/, ''),
            },
          },
        },
      },
    });
  }, [data, resolvedTheme, currency, hasData]);

  useEffect(() => {
    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, []);

  if (!hasData) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-[var(--fs-border)] text-center px-4">
        <p className="text-xs text-[var(--fs-text-muted)]">
          Record sales or wastage transactions to populate the 7-day trend comparison.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-64 w-full">
      <canvas ref={canvasRef} aria-label="Seven-day Sales versus Wastage chart" />
    </div>
  );
}
