"use client";
import { React, useEffect, useState } from "react";

export default function QuestionOptionDisplay({ optionsData }) {
  const optdata = optionsData.choices;

  const [selectedRank, setSelectedRank] = useState("");
  useEffect(() => {
    if (optionsData?.options?.length > 0) {
      setSelectedRank(optdata[2]); // Default to first item
    }
  }, [optionsData]);
  return (
    <div className="bg-gray-100 rounded p-4">
      {optionsData.type === "MCQ" && (
        <div className="flex flex-col space-y-2">
          {optdata.map((option, i) => {
            return (
              <label
                key={optionsData.id + "chk_" + i}
                className="flex items-center space-x-2"
              >
                <input
                  type="checkbox"
                  className="cursor-pointer"
                  checked={option.isCorrect}
                  readOnly
                />
                <span>{option.text}</span>
              </label>
            );
          })}
        </div>
      )}
      {optionsData.type === "TrueFalse" && (
        <div className="flex flex-col space-y-2">
          {optdata.map((option, i) => {
            return (
              <label
                key={optionsData.id + "TF_" + i}
                className="flex items-center space-x-2"
              >
                <input
                  type="radio"
                  className="form-radio"
                  checked={option.isCorrect}
                  readOnly
                />
                <span>{option.text}</span>
              </label>
            );
          })}
        </div>
      )}
      {optionsData.type === "Ranking" && (
        <div className="space-y-2">
          {optdata.map((option, i) => {
            return (
              <div
                key={optionsData.id + "raning_" + i}
                className="bg-white  border-gray-300 px-4 py-2  border text-sm font-medium"
              >
                {option}
              </div>
            );
          })}
        </div>
      )}
      {optionsData.type === "DropDown" && (
        <div className="p-4 w-full max-w-md mx-auto">
          <select
            className="w-full bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={selectedRank}
            onChange={(e) => setSelectedRank(e.target.value)}
          >
            {optdata.map((option, i) => (
              <option key={optionsData.id + "_DD_" + i} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      )}
      {optionsData.type === "Categorization" && (
        <div className=" w-full">
          <div className="grid grid-cols-3 gap-6 text-sm font-medium text-gray-700 mb-4">
            {optdata.Headers.map((title, i) => {
              return <div key={optionsData.id + "C_" + i}>{title}</div>;
            })}
          </div>
          <div className="grid grid-cols-3 gap-6">
            {/* Column A Bucket */}
            <div className="space-y-2">
              {optdata.categories.columnA.map((option, i) => {
                return (
                  <div
                    key={optionsData.id + "optA_" + i}
                    className="bg-white border border-gray-300 rounded px-4 py-2"
                  >
                    Column A
                  </div>
                );
              })}
            </div>

            {/* Column B Bucket */}
            <div className="space-y-2">
              <div className="bg-white border border-gray-300 rounded px-4 py-2">
                Column B
              </div>
              <div className="bg-white border border-gray-300 rounded px-4 py-2">
                Column B
              </div>
            </div>
          </div>
        </div>
      )}
      {optionsData.type === "FillInBlank" && (
        <div className="flex flex-col space-y-2">
          {optdata.map((option, i) => {
            console.log(i, "opt ", option);
            return (
              <label
                key={optionsData.id + "Fill_" + i}
                className="flex items-center space-x-2"
              >
                <input type="radio" className="form-radio" />
                <span>{option}</span>
              </label>
            );
          })}
        </div>
      )}
      ,
      {optionsData.type === "Scale" && (
        <div className="bg-gray-100 p-6 rounded-xl">
          <div className="flex justify-center space-x-4 mb-2">
            <button className="text-white w-20 h-7 rounded-lg bg-red-600">
              1
            </button>
            <button className="text-white w-20 h-7 rounded-lg bg-red-400">
              2
            </button>
            <button className="text-white w-20 h-7 rounded-lg bg-yellow-400">
              3
            </button>
            <button className="text-white w-20 h-7 rounded-lg bg-lime-500">
              4
            </button>
            <button className="text-white w-20 h-7 rounded-lg bg-green-600">
              5
            </button>
          </div>
          <div className="flex justify-between text-sm text-gray-700 px-2">
            <span>Not at all satisfied</span>
            <span>Extremely Satisfied</span>
          </div>
        </div>
      )}
    </div>
  );
}
