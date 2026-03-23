'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Settings() {
  const router = useRouter();
  const [settings, setSettings] = useState({
    notifications: true,
    darkMode: false,
  });

  const handleChange = (e) => {
    const { name, checked } = e.target;
    setSettings({ ...settings, [name]: checked });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    console.log('Updated Settings:', settings);
    //alert('Settings saved successfully!');
    router.push('/dashboard');
  };

  return (
    <div className="max-w-3xl mx-auto mt-12 p-8 bg-white rounded-lg shadow-lg">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Settings</h1>

      <form onSubmit={handleSubmit}>
        {/* Notifications */}
        <div className="mb-4 flex items-center justify-between">
          <label className="text-gray-600 font-medium">Enable Notifications</label>
          <input
            type="checkbox"
            name="notifications"
            checked={settings.notifications}
            onChange={handleChange}
            className="w-5 h-5"
          />
        </div>

        {/* Dark Mode */}
        <div className="mb-4 flex items-center justify-between">
          <label className="text-gray-600 font-medium">Dark Mode</label>
          <input
            type="checkbox"
            name="darkMode"
            checked={settings.darkMode}
            onChange={handleChange}
            className="w-5 h-5"
          />
        </div>

        {/* Save Button */}
        <button
          type="submit"
          className="w-full mt-4 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
        >
          Save Changes
        </button>
      </form>
    </div>
  );
}
