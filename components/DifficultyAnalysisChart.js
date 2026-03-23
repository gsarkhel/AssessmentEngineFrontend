"use client";

import { useRef, useEffect, useState } from "react";

export default function DifficultyAnalysisChart({ 
  data = [], 
  title = "Difficulty Analysis",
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
      // Show zero values for all categories when no API data
      const zeroData = [
        { category: "Easy", value: 0, color: "#22c55e" },
        { category: "Medium", value: 0, color: "#eab308" },
        { category: "Hard", value: 0, color: "#f97316" },
        { category: "Very Hard", value: 0, color: "#dc2626" }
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

    // Chart dimensions
    const padding = { top: 60, right: 60, bottom: 80, left: 80 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;

    // Find max value for scaling - use dynamic yMax based on actual data
    const maxValue = Math.max(...chartData.map(d => d.value), 0);
    // Round up to nearest 5 for cleaner grid lines, minimum of 40
    const yMax = Math.max(Math.ceil((maxValue * 1.1) / 5) * 5, 40);

    // Draw grid and axes
    drawGrid(ctx, padding, chartWidth, chartHeight, yMax);
    drawAxes(ctx, padding, chartWidth, chartHeight, chartData, yMax);
    
    // Draw bars
    drawBars(ctx, padding, chartWidth, chartHeight, chartData, yMax);

  }, [chartData, width, height]);

  const drawGrid = (ctx, padding, chartWidth, chartHeight, yMax) => {
    // Horizontal grid lines (every 5 units) - start from Y-axis
    ctx.strokeStyle = "#e5e7eb";
    ctx.lineWidth = 1;
    
    for (let i = 0; i <= yMax; i += 5) {
      const y = padding.top + chartHeight - (i / yMax) * chartHeight;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + chartWidth, y);
      ctx.stroke();
    }
  };

  const drawAxes = (ctx, padding, chartWidth, chartHeight, data, yMax) => {
    ctx.fillStyle = "#374151";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    // X-axis labels (categories)
    data.forEach((d, i) => {
      const x = padding.left + (i + 0.5) * (chartWidth / data.length);
      ctx.fillText(d.category, x, padding.top + chartHeight + 10);
    });

    // Y-axis labels (values)
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#374151";
    ctx.font = "12px sans-serif";
    
    for (let i = 0; i <= yMax; i += 5) {
      const y = padding.top + chartHeight - (i / yMax) * chartHeight;
      // Ensure the label is visible and properly positioned
      if (y >= padding.top && y <= padding.top + chartHeight) {
        ctx.fillText(i.toString(), padding.left - 10, y);
      }
    }

    // // Axis titles
    // ctx.textAlign = "center";
    // ctx.font = "14px sans-serif";
    // ctx.fillText("Difficulty Categories", width / 2, height - 20);
  };

  const drawBars = (ctx, padding, chartWidth, chartHeight, data, yMax) => {
    const barWidth = chartWidth / data.length * 0.6; // 60% of available space

    data.forEach((d, i) => {
      const x = padding.left + i * (chartWidth / data.length) + (chartWidth / data.length - barWidth) / 2;
      const barHeight = (d.value / yMax) * chartHeight;
      const y = padding.top + chartHeight - barHeight;

      // Draw bar with proper color
      ctx.fillStyle = d.color;
      ctx.fillRect(x, y, barWidth, barHeight);

      // Draw value label on top of bar
      ctx.fillStyle = "#374151";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(d.value.toString(), x + barWidth / 2, y - 5);
    });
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
