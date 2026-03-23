"use client";
import React from "react";
import AuditTrail from "./AuditTrail";

/**
 * Example component demonstrating the new AuditTrail functionality
 * This shows how to use the audit trail with a list of events
 */
const AuditTrailExample = () => {
  // Sample audit events data
  const sampleAuditEvents = [
    {
      id: 1,
      timestamp: "2024-01-10T09:00:00Z",
      action: "Created",
      user: { id: 1001, name: "John Doe" },
      description: "Question was initially created"
    },
    {
      id: 2,
      timestamp: "2024-01-12T14:30:00Z",
      action: "Updated",
      user: { id: 1002, name: "Jane Smith" },
      description: "Updated question text and options"
    },
    {
      id: 3,
      timestamp: "2024-01-15T10:15:00Z",
      action: "Published",
      user: { id: 1003, name: "Bob Johnson" },
      description: "Question was published to assessment"
    },
    {
      id: 4,
      timestamp: "2024-01-16T16:45:00Z",
      action: "Updated",
      user: { id: 1001, name: "John Doe" },
      description: "Fixed typo in question text"
    },
    {
      id: 5,
      timestamp: "2024-01-18T11:20:00Z",
      action: "Archived",
      user: { id: 1004, name: "Alice Brown" },
      description: "Question archived due to content review"
    }
  ];

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-4">Audit Trail Example</h2>
      <p className="text-gray-600 mb-6">
        This demonstrates the new audit trail with multiple events and horizontal scrolling.
      </p>
      
      <AuditTrail auditEvents={sampleAuditEvents} />
      
      <div className="mt-8 p-4 bg-gray-50 rounded-lg">
        <h3 className="font-semibold mb-2">Usage Example:</h3>
        <pre className="text-sm bg-white p-3 rounded border overflow-x-auto">
{`// Create audit events array from your data
const auditEvents = [];

// Add created event
if (questionData.creator && questionData.created_at) {
  auditEvents.push({
    id: 1,
    timestamp: questionData.created_at,
    action: "Created",
    user: questionData.creator,
    description: "Question was initially created"
  });
}

// Add updated event (if different from created)
if (questionData.updated_at && questionData.updated_at !== questionData.created_at) {
  auditEvents.push({
    id: 2,
    timestamp: questionData.updated_at,
    action: "Updated",
    user: questionData.updater || questionData.creator,
    description: "Question content was modified"
  });
}

// Pass only the auditEvents array to AuditTrail
<AuditTrail auditEvents={auditEvents} />`}
        </pre>
      </div>
    </div>
  );
};

export default AuditTrailExample;
