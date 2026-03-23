"use client";

import { useRef, useEffect, useState } from "react";

export default function AverageScoreTrendChart({ 
  data = [], 
  title = "Average Score Trend",
  width = 800,
  height = 400,
  className = ""
}) {
  const canvasRef = useRef(null);
  const [chartData, setChartData] = useState([]);

  // Default data if none provided (matching the image description)
  const defaultData = [
    { month: "Jan", score: 65 },
    { month: "Feb", score: 70 },
    { month: "Mar", score: 71 },
    { month: "Apr", score: 78 },
    { month: "May", score: 74 },
    { month: "Jun", score: 82 }
  ];

  useEffect(() => {
    // Always use the provided data, even if it's empty or has zero values
    if (data.length > 0) {
      setChartData(data);
    } else {
      // If no data provided, show empty chart
      setChartData([]);
    }
  }, [data]);

  useEffect(() => {
    if (!canvasRef.current) return;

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
    const padding = 60;
    const chartWidth = width - (padding * 2);
    const chartHeight = height - (padding * 2);

    // Set fixed range from 0 to 90 as shown in image
    const yMin = 0;
    const yMax = 90;

    // Grid and axes
    drawGrid(ctx, padding, chartWidth, chartHeight, yMin, yMax);
    
    // Only draw chart elements if we have data
    if (chartData.length > 0) {
      drawAxes(ctx, padding, chartWidth, chartHeight, chartData, yMin, yMax);
      drawLineChart(ctx, padding, chartWidth, chartHeight, chartData, yMin, yMax);
      drawDataPoints(ctx, padding, chartWidth, chartHeight, chartData, yMin, yMax);
    } else {
      // Draw empty chart with just grid and axes labels
      drawEmptyChart(ctx, padding, chartWidth, chartHeight, yMin, yMax);
    }
    
    // Draw legend on canvas
    drawLegend(ctx, padding, chartWidth, chartHeight);

  }, [chartData, width, height]);

  const drawGrid = (ctx, padding, chartWidth, chartHeight, yMin, yMax) => {
    ctx.strokeStyle = "#e0f2fe"; // Light blue grid lines as shown in image
    ctx.lineWidth = 1;
    
    // Horizontal grid lines (every 10 points) - only horizontal lines as in image
    const gridInterval = 10;
    const startY = Math.ceil(yMin / gridInterval) * gridInterval;
    
    for (let score = startY; score <= yMax; score += gridInterval) {
      const y = padding + chartHeight - ((score - yMin) / (yMax - yMin)) * chartHeight;
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(padding + chartWidth, y);
      ctx.stroke();
    }
  };

  const drawAxes = (ctx, padding, chartWidth, chartHeight, data, yMin, yMax) => {
    ctx.fillStyle = "#000000"; // Black text as shown in image
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    // X-axis labels (months)
    data.forEach((d, i) => {
      const x = padding + (i / (data.length - 1)) * chartWidth;
      ctx.fillText(d.month, x, padding + chartHeight + 10);
    });

    // Y-axis labels (scores) - from 0 to 90 as shown in image
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const gridInterval = 10;
    const startY = 0; // Start from 0 as shown in image
    const endY = 90; // End at 90 as shown in image
    
    for (let score = startY; score <= endY; score += gridInterval) {
      const y = padding + chartHeight - ((score - yMin) / (yMax - yMin)) * chartHeight;
      ctx.fillText(score.toString(), padding - 10, y);
    }
  };

  const drawLineChart = (ctx, padding, chartWidth, chartHeight, data, yMin, yMax) => {
    // Draw filled area first (light blue fill under the line)
    ctx.fillStyle = "#e0f2fe"; // Light blue fill as shown in image
    ctx.beginPath();
    
    // Start from bottom left
    const firstX = padding + (0 / (data.length - 1)) * chartWidth;
    const firstY = padding + chartHeight;
    ctx.moveTo(firstX, firstY);
    
    // Draw line along data points
    data.forEach((d, i) => {
      const x = padding + (i / (data.length - 1)) * chartWidth;
      const y = padding + chartHeight - ((d.score - yMin) / (yMax - yMin)) * chartHeight;
      ctx.lineTo(x, y);
    });
    
    // Close the path to bottom right
    const lastX = padding + ((data.length - 1) / (data.length - 1)) * chartWidth;
    const lastY = padding + chartHeight;
    ctx.lineTo(lastX, lastY);
    ctx.closePath();
    ctx.fill();
    
    // Draw the line on top
    ctx.strokeStyle = "#3b82f6"; // Blue line as shown in image
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    data.forEach((d, i) => {
      const x = padding + (i / (data.length - 1)) * chartWidth;
      const y = padding + chartHeight - ((d.score - yMin) / (yMax - yMin)) * chartHeight;
      
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  };

  const drawDataPoints = (ctx, padding, chartWidth, chartHeight, data, yMin, yMax) => {
    data.forEach((d, i) => {
      const x = padding + (i / (data.length - 1)) * chartWidth;
      const y = padding + chartHeight - ((d.score - yMin) / (yMax - yMin)) * chartHeight;
      
      // Draw white border first
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 2 * Math.PI);
      ctx.fill();
      
      // Draw blue center
      ctx.fillStyle = "#3b82f6";
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fill();
    });
  };

  const drawEmptyChart = (ctx, padding, chartWidth, chartHeight, yMin, yMax) => {
    ctx.fillStyle = "#000000"; // Black text
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";

    // Draw Y-axis labels (scores) - from 0 to 90
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const gridInterval = 10;
    const startY = 0;
    const endY = 90;
    
    for (let score = startY; score <= endY; score += gridInterval) {
      const y = padding + chartHeight - ((score - yMin) / (yMax - yMin)) * chartHeight;
      ctx.fillText(score.toString(), padding - 10, y);
    }

    // Draw "No Data" message in the center
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#9ca3af"; // Gray text
    ctx.font = "14px sans-serif";
    ctx.fillText("No data available", padding + chartWidth / 2, padding + chartHeight / 2);
  };

  const drawLegend = (ctx, padding, chartWidth, chartHeight) => {
    // Position legend centered horizontally above the chart area
    const legendText = "Average Score";
    ctx.font = "12px sans-serif";
    const textWidth = ctx.measureText(legendText).width;
    const rectangleWidth = 30;
    const squareSize = 12;
    const spacing = 8; // Increased spacing
    const totalWidth = rectangleWidth + spacing + textWidth;
    
    const legendX = padding + (chartWidth - totalWidth) / 2;
    const legendY = padding - 30; // Above the chart area
    
    // Draw rectangle with dark blue border and light blue fill
    ctx.fillStyle = "#e0f2fe"; // Light blue fill
    ctx.fillRect(legendX, legendY, rectangleWidth, squareSize);
    
    ctx.strokeStyle = "#1e40af"; // Dark blue border
    ctx.lineWidth = 1;
    ctx.strokeRect(legendX, legendY, rectangleWidth, squareSize);
    
    // Draw "Average Score" text
    ctx.fillStyle = "#6b7280"; // Gray text
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(legendText, legendX + rectangleWidth + spacing, legendY + squareSize / 2);
  };

  return (
    <div className={`bg-white rounded-lg shadow-lg p-6 ${className}`}>
      <div className="text-center mb-4">
        <h3 className="text-lg font-semibold text-gray-800 font-sans mb-2">{title}</h3>
      </div>
      
      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          className="rounded"
        />
      </div>
    </div>
  );
}
