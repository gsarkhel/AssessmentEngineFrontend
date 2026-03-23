export default function DropDownList({ id, label, options, defaultSelection, wrapperClass, value, onChange, placeholder, classList }) {
  const handleChange = (e) => {
    if (onChange) {
      onChange(e.target.value);
    }
  };

  return (
    <div className={wrapperClass?wrapperClass:''}>
      {label && <label className="block font-medium frm_label">{label}</label>}
      <select 
        className={`w-full px-3 h-[38px] frm_input ${classList || ''}`}
        value={value || ''}
        onChange={handleChange}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((element, index) => {
          // Handle both object and string options
          const optionValue = typeof element === 'object' ? element.value : element;
          const optionLabel = typeof element === 'object' ? element.label : element;
          const optionKey = typeof element === 'object' ? element.value || element.id || index : element;
          
          return <option key={optionKey} value={optionValue}>{optionLabel}</option>;
        })}
      </select>
    </div>
  );
}
