"use client";

export default function Button({ id, text, icon, iconPosition, classList = "", onClicked, disabled = false, type, tooltip, title, style = {} }) {
  return (
    <button 
      {...(type && { type })} 
      id={id ? id : "button"} 
      disabled={disabled} 
      className={`${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-blue-700'} inline-flex items-center gap-2 whitespace-nowrap bg-blue-600 text-white py-2 px-6 rounded-md transition ${classList}`} 
      style={{ whiteSpace: "nowrap", ...style }}
      onClick={disabled ? undefined : onClicked}
      title={tooltip || title}
    >
      {icon && !iconPosition && <span>{icon}</span>}
      <span>{text}</span>
      {iconPosition && <span>{icon}</span>}
    </button>
  );
}
