import { useEffect, useState } from "react";

export default function SearchBar({ placeholder, inputText, onChangeValue, addClss = "", iconClass = "" }) {
  const [inputValue, setiInputValue] = useState("");
  
  useEffect(() => {
    setiInputValue(inputText || "");
  }, [inputText]);
  
  const handleChange = (e) => {
    const newValue = e.target.value;
    setiInputValue(newValue);
    if (onChangeValue) {
      onChangeValue(newValue);
    }
  };
  
  return (
    <div className="conty_header_search_ar">
      <span className={"ch_search_icon" + iconClass}>
        <i className="far fa-search"></i>
      </span>
      <input
        type="text"
        value={inputValue}
        className={"w-full pl-10 pr-4 py-2  rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent" + addClss}
        placeholder={placeholder}
        onChange={handleChange}
      />
    </div>
  );
}
