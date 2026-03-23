"use client";
import React from "react";

// Simple date format dd/mm/yyyy
const formatDate = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const AuditTrailItem = ({ userId, date, name, action, description }) => {
  // Get action color based on action type
  const getActionColor = (action) => {
    switch (action.toLowerCase()) {
      case 'created': return 'text-teal-700';
      case 'updated': return 'text-yellow-700';
      case 'deleted': return 'text-red-700';
      case 'published': return 'text-green-700';
      case 'archived': return 'text-gray-700';
      case 'answered': return 'text-blue-700';
      default: return 'text-blue-700';
    }
  };

  return (
    <div className="relative flex flex-col items-start">
      {/* Dot above card */}
      <span className="absolute -top-2 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[#19a69b] border border-white shadow"></span>

      {/* Card */}
      <div className="min-w-[200px] max-w-[250px] bg-[#eaf6ff] rounded-lg px-4 py-3 shadow-sm min-h-[90px] flex flex-col">
        <div className="flex justify-between items-center text-[11px] font-semibold text-gray-600 mb-1">
          <span>{userId}</span>
          <span>{date}</span>
        </div>
        <div className="text-sm font-medium text-gray-800 mb-1 flex-shrink-0">
          {name} <span className={getActionColor(action)}> {action}</span> this record.
        </div>
        {description && (
          <div className="text-xs text-gray-600 italic overflow-hidden flex-1">
            <div className="line-clamp-3">
              {description}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const AuditTrail = ({ auditEvents }) => {
  // Return null if no audit events provided
  if (!auditEvents || !Array.isArray(auditEvents) || auditEvents.length === 0) {
    return null;
  }

  // Sort events by timestamp (oldest first for timeline)
  const sortedEvents = [...auditEvents].sort((a, b) => {
    const dateA = new Date(a.timestamp || a.date || a.createdAt);
    const dateB = new Date(b.timestamp || b.date || b.createdAt);
    return dateA - dateB;
  });

  // Map events to display format
  const items = sortedEvents.map(event => ({
    id: `User ID: ${event.user?.custom_id || event.user?.id || String(event.user?.id || event.userId || "").padStart(4, "0")}`,
    date: formatDate(event.timestamp || event.date || event.createdAt),
    name: event.user?.username || event.user?.name || event.userName || event.name || "-",
    action: event.action || event.type || "Modified",
    description: event.description || event.comment || null,
  }));

  return (
    <div className="border border-gray-200 rounded-lg p-4 mt-6 bg-white">
      <h3 className="font-medium mb-3">Audit Trail</h3>

      {/* Timeline line */}
      {/* Enable horizontal scroll if the timeline items exceed the available width */}
      <div className="relative pt-4 overflow-x-auto">
        <div className="absolute top-5 left-0 right-0 h-px bg-gray-300"></div>

        {/* w-max allows the inner flex container to expand beyond the viewport enabling scrolling */}
        <div className="flex gap-8 relative w-max h-max ">
          {items.map((it, idx) => (
            <AuditTrailItem
              key={idx}
              userId={it.id}
              date={it.date}
              name={it.name}
              action={it.action}
              description={it.description}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default AuditTrail; 