"use client";

export default function OJTTimeSpentChart({ data }) {
  // Handle different data formats
  let chartData = data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    // If data is an object, try to extract the array
    chartData = data.time_spent_per_task || data.data || Object.values(data);
  }
  
  if (!chartData || !Array.isArray(chartData) || chartData.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Time Spent Per Task</h3>
        <div className="text-center text-gray-500 py-8">No data available</div>
      </div>
    );
  }

  const isMinutes = Boolean(chartData[0]?.minutes);
  const maxValue = Math.max(
    ...chartData.map((item) =>
      isMinutes ? (item.minutes ?? 0) : (item.time_spent_hours ?? item.hours ?? 0)
    )
  );

  // Use a clean integer tick scale (matches the screenshot: 0..N)
  // Ensure we always show at least 0..3 tick labels (user request).
  const maxTickRaw = maxValue === 0 ? 1 : Math.ceil(maxValue);
  const maxTick = Math.max(3, maxTickRaw);
  const rowCount = chartData.length;
  const plotHeight = Math.max(220, rowCount * 34);
  const unitLabel = isMinutes ? "Minutes" : "Hours";

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6">
      <h3 className="text-sm font-semibold text-gray-600 text-center mb-4">Time Spent Per Task</h3>

      <div className="flex">
        {/* Y-axis labels */}
        <div className="w-56 pr-4" style={{ height: `${plotHeight}px` }}>
          <div className="flex flex-col" style={{ height: `${plotHeight}px` }}>
            {chartData.map((task, index) => {
              const taskName = task.task_title || task.name || task.task || task.task_name;
              return (
                <div
                  key={task.task_id || task.id || index}
                  className="flex items-center justify-end"
                  style={{ height: `${100 / rowCount}%` }}
                >
                  <div className="text-sm text-gray-600 text-right w-full truncate" title={taskName}>
                    {taskName}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Chart area */}
        <div className="flex-1">
          <div className="relative" style={{ height: `${plotHeight}px` }}>
            {/* Y-axis line */}
            <div
              className="absolute left-0 top-0 bottom-0 border-l-2 border-gray-300"
              style={{ zIndex: 50 }}
            />

            {/* Grid lines */}
            {Array.from({ length: maxTick + 1 }, (_, i) => i).map((tick) => (
              <div
                key={tick}
                className={`absolute top-0 bottom-0 border-l ${tick === 0 ? "border-gray-300" : "border-gray-200"}`}
                style={{ left: `${(tick / maxTick) * 100}%`, zIndex: 5 }}
              />
            ))}

            {/* Y-axis tick marks aligned to task rows */}
            {/* {Array.from({ length: rowCount }, (_, index) => (
              <div
                key={index}
                className="absolute bg-gray-400"
                style={{
                  left: 0,
                  width: 8,
                  height: 2,
                  top: `${(((index + 0.5) * 100) / rowCount)}%`,
                  transform: "translateY(-1px)",
                  zIndex: 10,
                }}
              />
            ))} */}

            {/* Horizontal grid lines (exclude top boundary; keep bottom boundary) */}
            {Array.from({ length: rowCount }, (_, i) => i + 1).map((index) => (
              <div
                key={index}
                className="absolute left-0 right-0 border-b border-gray-200"
                style={{ top: `${(index * 100) / rowCount}%`, zIndex: 5 }}
              />
            ))}

            {/* Bars */}
            {chartData.map((task, index) => {
              const taskValue = isMinutes ? (task.minutes ?? 0) : (task.time_spent_hours ?? task.hours ?? 0);
              const barWidth = maxTick > 0 ? (taskValue / maxTick) * 100 : 0;

              return (
                <div
                  key={task.task_id || task.id || index}
                  className="absolute flex items-center"
                  style={{
                    // Inset slightly to avoid sharing exact pixel edges with grid lines.
                    top: `calc(${(index * 100) / rowCount}% + 0.5px)`,
                    height: `calc(${100 / rowCount}% - 0.5px)`,
                    width: `${barWidth}%`,
                    zIndex: 30,
                  }}
                >
                  <div
                    className="h-5 w-full rounded-none"
                    style={{
                      backgroundColor:
                        taskValue > 0 ? "rgba(59, 130, 246, 0.88)" : "#99C8EB",
                      minWidth: taskValue > 0 ? undefined : "5px",
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* X-axis ticks */}
          <div className="flex justify-between text-xs text-gray-400 mt-1 px-1">
            {Array.from({ length: maxTick + 1 }, (_, i) => i).map((tick) => (
              <div key={tick}>{tick}</div>
            ))}
          </div>

          {/* X-axis unit */}
          <div className="text-xs text-gray-500 text-center mt-1">{unitLabel}</div>
        </div>
      </div>
    </div>
  );
}
