import React, { useState, useEffect, useRef } from "react";

export default function DropdownWithTags({ label, data, value = [], onChange }) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  console.log(data, value);
  const toggleLanguage = (language) => {
    const exists = value.some((l) => l.code === language.code);
    const updated = exists ? value.filter((lang) => lang.code !== language.code) : [...value, language];
    onChange(updated); // Only update from parent
  };

  const removeLanguage = (language) => {
    const updated = value.filter((lang) => lang.code !== language.code);
    onChange(updated);
  };

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    }
    if (typeof document !== 'undefined') {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, []);

  return (
    <div ref={dropdownRef}>
      <label className="block font-medium frm_label">{label}</label>

      <div className="frm_input flex flex-wrap gap-2 p-2 border rounded-2xl min-h-[50px] cursor-pointer !h-auto " onClick={() => setIsDropdownOpen(!isDropdownOpen)}>
        {value.length === 0 && <span className="text-gray-400">{label}</span>}
        {value &&
          value?.map((lang, index) => (
            <div key={index} className="flex items-center gap-2 px-3 py-1 border rounded-md text-sm bg-white" onClick={(e) => e.stopPropagation()}>
              <span>{lang.name}</span>
              <button type="button" className="text-gray-500 hover:text-gray-700" onClick={() => removeLanguage(lang)}>
                ✕
              </button>
            </div>
          ))}
      </div>

      {isDropdownOpen && (
        <div className="absolute mt-1 w-full bg-white border rounded-md shadow-lg z-10 max-h-60 overflow-y-auto">
          {data.map((language, idx) => {
            const isSelected = value.some((l) => l.code === language.code);
            return (
              <div key={idx} className={`px-4 py-2 cursor-pointer hover:bg-gray-100 ${isSelected ? "bg-gray-100" : ""}`} onClick={() => toggleLanguage(language)}>
                {language.name}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
