import React from "react";

export default function TableRowLoading({ noOfCols = 1 }) {
  return (
    <tr className="animate-pulse">
      {Array.from({ length: noOfCols }).map((_, i) => (
        <td key={i} className="p-0 m-0">
          <div className="h-4 bg-gray-200 rounded w-full"></div>
        </td>
      ))}
    </tr>
  );
}
