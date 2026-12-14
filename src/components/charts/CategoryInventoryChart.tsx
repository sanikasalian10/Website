import React, { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { useTheme } from '../../context/ThemeContext';
import type { CurrencyCode } from '../../types/finsmart';
import { formatCurrency, type CategoryBreakdownItem } from '../../lib/inventoryUtils';

interface CategoryInventoryChartProps {
  data: CategoryBreakdownItem[];
  currency: CurrencyCode;
}

export function CategoryInventoryChart({ data, currency }: CategoryInventoryChartProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'doughnut'> | null>(null);
  const { resolvedTheme } = useTheme();

  const nonZero = data.filter((d) => d.stockValue > 0 || d.stockQuantity > 0);
  const hasData = nonZero.length > 0;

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
    const palette = isDark
      ? ['#D9AD56', '#4BA982', '#70A7D9', '#E6AA45', '#9D8CD9', '#E16B6B', '#67B8A8', '#A5A5AC']
      : ['#A87926', '#398B68', '#397BB5', '#B7791F', '#6B5CA5', '#C94F50', '#2E8B7A', '#727782'];

    const cardBg = isDark ? '#191A1F' : '#FFFFFF';
    const labelColor = isDark ? '#A5A5AC' : '#727782';
    const tooltipBg = isDark ? '#222329' : '#FFFFFF';
    const tooltipText = isDark ? '#F5F5F5' : '#20232A';
    const tooltipBorder = isDark ? '#303138' : '#E3E6EB';

    const labels = nonZero.map((d) => d.category);
    const values = nonZero.map((d) => (d.stockValue > 0 ? d.stockValue : d.stockQuantity));
    const useValueMode = nonZero.some((d) => d.stockValue > 0);

    if (chartRef.current) {
      const chart = chartRef.current;
      chart.data.labels = labels;
      chart.data.datasets[0].data = values;
      chart.data.datasets[0].backgroundColor = palette.slice(0, nonZero.length);
      chart.data.datasets[0].borderColor = cardBg;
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
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: palette.slice(0, nonZero.length),
            borderColor: cardBg,
            borderWidth: 2,
            hoverOffset: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '66%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              color: labelColor,
              boxWidth: 10,
              boxHeight: 10,
              padding: 12,
              usePointStyle: true,
              pointStyle: 'rectRounded',
              font: { family: "'DM Sans', sans-serif", size: 11 },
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
              label: (ctx) => {
                const idx = ctx.dataIndex;
                const item = nonZero[idx];
                if (!item) return '';
                return useValueMode
                  ? ` ${item.category}: ${formatCurrency(item.stockValue, currency)} (${item.productCount} SKUs)`
                  : ` ${item.category}: ${item.stockQuantity} units`;
              },
            },
          },
        },
      },
    });
  }, [nonZero, resolvedTheme, currency, hasData]);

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
          Add products and stock batches to view category valuation breakdown.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-64 w-full">
      <canvas ref={canvasRef} aria-label="Category-wise inventory chart" />
    </div>
  );
}
