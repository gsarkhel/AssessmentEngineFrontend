"use client";
import { React, useEffect, useState } from "react";

export default function QuestionHeader({
  questionText,
  callbackMethod,
  qSelected,
  onInfoClick,
  onGuideClick,
  onEditClick,
  onDeleteClick,
}) {
  {
    console.log(questionText, " q text");
  }
  return (
    <div className="flex items-center justify-between question_details_top_section relative">
      <label className="flex items-center space-x-3">
        <input
          type="checkbox"
          className="cursor-pointer"
          checked={qSelected}
          onChange={(e) => {
            callbackMethod(e.target.checked);
          }}
        />
        <span 
          className="text-gray-800 font-medium question-preview"
          dangerouslySetInnerHTML={{ __html: questionText }}
        />
      </label>
      {/* <!-- Right: Icons --> */}
      {/* <div className="flex items-center space-x-4 text-gray-700">
      <button title="Info" onClick={onInfoClick}>
        <i className="fas fa-info-circle"></i>
      </button>
        <button title="View Guide" onClick={onGuideClick}>
          <img
            src="/assets/img/add_to_bank_icon.svg"
            width="25"
            height="25"
            alt="View Guide"
          />
        </button>
        <button title="Edit" onClick={onEditClick}>
          <i className="fas fa-edit"></i>
        </button>
        <button title="Delete" className="text-red-600" onClick={onDeleteClick}>
          <i className="fas fa-trash-alt"></i>
        </button>
      </div> */}
    </div>
  );
}
