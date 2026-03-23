import Button from "@/components/Button";

import QuestionHeader from "@/components/QuestionHeader";
import QuestionOptionDisplay from "@/components/QuestionOptionsDisplay";
import { useState } from "react";
export default function QListView({ data, id, handleQuestionSelector, isSelected ,onEditClick}) {
  const handleSelection = () => {
    handleQuestionSelector(id);
  };
  const questionClicked = () =>{
    onEditClick()
  }
  {console.log(data, '--------------')}
  
  return (
         
    <tr key={data.id} className="border-b  hover:bg-gray-50 bg-gray-100">
        <td className="px-4 py-3">
        <input
          type="checkbox"
          className="cursor-pointer"
          checked={isSelected}
          onChange={(e) => {
            handleSelection();
          }}
        />
        </td>
        
             
    <td className="px-4 py-3 text-sm ">{data.id}</td>
    <td className="px-4 py-3 text-sm cursor-pointer" onClick={questionClicked}>{data.title}</td>
    <td className="px-4 py-3 text-sm">{data.type}</td>
    <td className="px-4 py-3 text-sm space-x-1">
    <span
            key={data.languages}
            className=" px-2 py-0.5 rounded text-s"
        >
            {data.languages}
        </span>
        
        {/* {data.languages.split(",").map((lang, index) => (
        <span
            key={lang}
            className="text-blue-700 px-2 py-0.5 rounded text-xs"
        >
            {lang}
        </span>
        ))} */}
    </td>
    <td className="px-4 py-2 flex gap-2">
        {data.tags.map((tag) => (
        <span
            key={tag}
            className="bg-teal-700 text-white text-sm px-3 py-1 rounded-full"
        >
            {tag}
        </span>
        ))}
    </td>
    </tr>
            
     
  );
}
