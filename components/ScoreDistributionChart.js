"use client";

import { useRef, useEffect, useState } from "react";

export default function ScoreDistributionChart({ 
  data = [], 
  title = "Score Distribution",
  width = 800,
  height = 500,
  className = ""
}) {
  const canvasRef = useRef(null);
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    // Use provided data from API if available, otherwise show empty array (will render zeros)
    if (data && data.length > 0) {
      setChartData(data);
    } else {
      // Show zero values for all score ranges when no API data
      const zeroData = [
        { range: "0-20", value: 0, color: "#3b82f6" },
        { range: "21-40", value: 0, color: "#3b82f6" },
        { range: "41-60", value: 0, color: "#3b82f6" },
        { range: "61-80", value: 0, color: "#3b82f6" },
        { range: "81-100", value: 0, color: "#3b82f6" }
      ];
      setChartData(zeroData);
    }
  }, [data]);

  useEffect(() => {
    if (!canvasRef.current || chartData.length === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const devicePixelRatio = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;

    // Set canvas size
    canvas.width = width * devicePixelRatio;
    canvas.height = height * devicePixelRatio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(devicePixelRatio, devicePixelRatio);

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Calculate required left padding based on y-axis label text width
    ctx.font = "14px sans-serif";
    const yAxisLabel = "Number of Students";
    const textMetrics = ctx.measureText(yAxisLabel);
    const textWidth = textMetrics.width;
    // When rotated 90 degrees, text width becomes height, so we need enough space
    // Add extra padding to ensure text doesn't overflow (textWidth/2 + some margin)
    // But don't exceed 30% of canvas width to prevent excessive padding on small screens
    const calculatedPadding = Math.ceil(textWidth / 2) + 20;
    const maxPadding = Math.floor(width * 0.3); // Max 30% of canvas width
    const minLeftPadding = Math.min(Math.max(80, calculatedPadding), maxPadding);
    
    // Chart dimensions
    const padding = { top: 60, right: 60, bottom: 80, left: minLeftPadding };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Find max value for scaling - use dynamic yMax based on actual data
    const maxValue = Math.max(...chartData.map(d => d.value), 0);
    // Round up to nearest 5 for cleaner grid lines, minimum of 40
    const yMax = Math.max(Math.ceil((maxValue * 1.1) / 5) * 5, 40);

    // Draw grid and axes
    drawGrid(ctx, padding, chartWidth, chartHeight, yMax);
    drawAxes(ctx, padding, chartWidth, chartHeight, chartData, yMax, width, height);
    
    // Draw bars
    drawBars(ctx, padding, chartWidth, chartHeight, chartData, yMax);

    // Draw legend
    drawLegend(ctx, width, padding.top);

  }, [chartData, width, height]);

  const drawGrid = (ctx, padding, chartWidth, chartHeight, yMax) => {
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    
    // Horizontal grid lines (every 5 units)
    for (let i = 0; i <= yMax; i += 5) {
      const y = padding.top + chartHeight - (i / yMax) * chartHeight;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + chartWidth, y);
      ctx.stroke();
    }
  };

  const drawAxes = (ctx, padding, chartWidth, chartHeight, data, yMax, width, height) => {
    ctx.fillStyle = "#374151";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    // X-axis labels (score ranges)
    data.forEach((d, i) => {
      const x = padding.left + (i + 0.5) * (chartWidth / data.length);
      ctx.fillText(d.range, x, padding.top + chartHeight + 10);
    });

    // Y-axis labels (number of students)
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    
    for (let i = 0; i <= yMax; i += 5) {
      const y = padding.top + chartHeight - (i / yMax) * chartHeight;
      ctx.fillText(i.toString(), padding.left - 10, y);
    }

    // Axis titles
    ctx.textAlign = "center";
    ctx.font = "14px sans-serif";
    ctx.fillText("Score Range (%)", width / 2, height - 20);
    
    // Draw y-axis label (Number of Students)
    // Position it at the center of the left padding area to ensure it fits
    ctx.save();
    ctx.font = "14px sans-serif";
    const yAxisLabel = "Number of Students";
    const labelX = padding.left / 2;
    ctx.translate(labelX, height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(yAxisLabel, 0, 0);
    ctx.restore();
  };

  const drawBars = (ctx, padding, chartWidth, chartHeight, data, yMax) => {
    const barWidth = chartWidth / data.length * 0.6; // 60% of available space

    data.forEach((d, i) => {
      const x = padding.left + i * (chartWidth / data.length) + (chartWidth / data.length - barWidth) / 2;
      const barHeight = (d.value / yMax) * chartHeight;
      const y = padding.top + chartHeight - barHeight;

      // Draw bar
      ctx.fillStyle = d.color;
      ctx.fillRect(x, y, barWidth, barHeight);

      // No value labels on top of bars (matching reference image)
    });
  };

  const drawLegend = (ctx, width, topPadding) => {
    const legendX = width / 2;
    const legendY = topPadding - 30;

    // Legend background
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.fillRect(legendX - 90, legendY - 12, 180, 24);

    // Legend color box - wider rectangle
    ctx.fillStyle = "#3b82f6";
    ctx.fillRect(legendX - 80, legendY - 6, 20, 12);

    // Legend text
    ctx.fillStyle = "#374151";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Number of Students", legendX - 55, legendY);
  };

  return (
    <div className={`bg-white rounded-lg shadow-lg p-6 ${className}`}>
      <div className="flex items-center justify-center mb-4">
        <h3 className="text-lg font-semibold text-gray-800 font-sans">{title}</h3>
      </div>
      
      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          className=" rounded"
        />
      </div>
    </div>
  );
}
