'use client';
import { useEffect, useState } from 'react';

export default function WorkdayDataPage() {
  const [workers, setWorkers] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchData() {
      try {
        // Use the WorkdayApiClient to get user data
        const response = await fetch('/api/workday/workers');
        
        if (!response.ok) {
          const errorData = await response.json();
          setError(errorData.error || "Failed to retrieve Workday data");
          return;
        }

        const data = await response.json();
        setWorkers(data.workers || []);
       
      } catch (err) {
        console.error("Error fetching Workday data:", err);
        setError("Unexpected error occurred.");
      }
    }

    fetchData();
  }, []);

  return (
    <div className="p-4">
      <h2 className="text-xl font-bold mb-4">Workday Employees</h2>
      {error && <p className="text-red-500">{error}</p>}
      <ul className="space-y-2">
        {workers.map((worker, i) => (
          <li key={i} className="p-2 bg-gray-100 rounded">
            <strong>ID:</strong> {worker?.worker_id?.value} <br />
            <strong>Name:</strong> {worker?.name?.givenName} {worker?.name?.familyName} <br />
            <strong>Title:</strong> {worker?.jobTitle} <br />
            <strong>Org:</strong> {worker?.organization?.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
