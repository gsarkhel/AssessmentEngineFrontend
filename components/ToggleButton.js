"use client";
import React, { useEffect, useState } from "react";

export default function ToggleButton({ tooltip="", id, text, onToggle, toggleState, labelStyle, toggleStyle, isToggleAll = false, activeState = false, disabled = false}) {
  useEffect(()=>{
    //  console.log(id, toggleState, activeState)
  },[toggleState,activeState])
  // Removed the problematic useEffect that was automatically calling onToggle
  return (
    <div className="toggle_button_tbl">
     {text && <div className={`tswitch_text ${labelStyle && labelStyle}`}>{text}</div>}
      <div className="tswitch">
        <input
          type="checkbox"
          checked={toggleState}
          className={disabled ? "opacity-50" : "cursor-pointer"}
          id={id}
          disabled={disabled}
          onChange={(e) => {
            // console.log(e.target.checked,'on chage',toggleState)
           onToggle && onToggle(e.target.checked, "clicked");
          }}
          style={disabled ? { cursor: 'not-allowed' } : {}}
        />
        <label htmlFor={id} className={disabled ? "opacity-50" : ""} style={disabled ? { cursor: 'not-allowed' } : {}} title={tooltip}>Toggle</label>
      </div>
    </div>
  );
}
