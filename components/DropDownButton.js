import { useState, useEffect, useRef } from "react";

export default function DropDownButton({buttonText = "Publish",  menu = [], onClickMenu, icon = null, disabled = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Check if all menu items are disabled
  const allItemsDisabled = menu.length > 0 && menu.every(item => 
    typeof item === 'object' && item.disabled === true
  );
  
  const isButtonDisabled = disabled || allItemsDisabled;

  const toggleDropdown = () => {
    if (!isButtonDisabled) {
      setIsOpen(!isOpen);
    }
  };
console.log('menu ', menu)
  const handleClick = (item) => {
    setIsOpen(false); // close dropdown
    onClickMenu?.(item); // call callback if exists
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    
    if (isOpen) {
      if (typeof document !== 'undefined') {
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
      }
    }
  }, [isOpen]);

  // Helper function to render menu item
  const renderMenuItem = (item, index) => {
    if (typeof item === 'string') {
      return item;
    }
    
    if (typeof item === 'object' && item.label) {
      const isDisabled = item.disabled;
      return (
        <div className={`flex items-center gap-2 ${isDisabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
          {item.icon && <i className={`fas ${item.icon}`}></i>}
          <span>{item.label}</span>
        </div>
      );
    }
    
    return item;
  };

  return (
    <div ref={dropdownRef} className="relative inline-block text-left">
      <button
        onClick={toggleDropdown}
        disabled={isButtonDisabled}
        className={`button_gen ${isButtonDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} text-white px-4 py-2 rounded-md flex items-center gap-1 h-10`}
        title={isButtonDisabled ? "Export options are disabled" : `Export report as ${menu.join(", ")}`}
      >
        {icon && <span className="mr-1 flex items-center">{icon}</span>}
        <span className="truncate overflow-hidden whitespace-nowrap max-w-[100px]">{buttonText}</span>
        <svg
          className="w-4 h-4 ml-1 flex-shrink-0 self-center"
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.192l3.71-3.96a.75.75 0 111.08 1.04l-4.25 4.54a.75.75 0 01-1.08 0l-4.25-4.54a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-2 min-w-[140px] w-max rounded-md shadow-lg bg-[#3884bc] text-white z-10">
          <ul className="py-1 text-sm">
            {menu.map((item, index) => (
              <li
                key={index}
                className={`px-4 py-2 cursor-pointer whitespace-nowrap ${
                  typeof item === 'object' && item.disabled 
                    ? 'opacity-50 cursor-not-allowed hover:bg-transparent' 
                    : 'hover:bg-[#2e6c9e]'
                }`}
                onClick={() => {
                  if (typeof item === 'object' && item.disabled) {
                    return; // Don't allow clicking on disabled items
                  }
                  handleClick(item);
                }}
              >
                {renderMenuItem(item, index)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
