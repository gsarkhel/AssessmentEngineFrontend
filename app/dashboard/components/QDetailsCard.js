import Button from "@/components/Button";

import QuestionHeader from "@/components/QuestionHeader";
import QuestionOptionDisplay from "@/components/QuestionOptionsDisplay";
import { useState, useEffect } from "react";
import { stripTags } from "@/app/utils/utils";
import { useRouter } from "next/navigation";

export default function QDetailsCard({ data, id, handleQuestionSelector, isSelected, onEdit, onCheckboxChenge, canEdit = true }) {
  const handleSelection = () => {
    handleQuestionSelector(id);
  };
  const router = useRouter();
  const TypeOfQuestions = [
    { text: "Single Choice", value: "SingleChoice", minOpt: "3" },
    { text: "Multiple Choice", value: "MultipleChoice", minOpt: "4" },
    { text: "True or False", value: "TrueFalse", minOpt: "2" },
    { text: "Drop Down", value: "Dropdown", minOpt: "2" },
    { text: "Matching", value: "Matching", minOpt: "3" },
    { text: "Ranking", value: "Ranking", minOpt: "4" },
    { text: "Fill in the Blank", value: "FillInTheBlank", minOpt: "3" },
  ];

  function getQuestionText(qtype, questionData = null) {
    const match = TypeOfQuestions.find((q) => q.value === qtype);
    if (!match) return null;
    
    // Special handling for MultipleChoice: check if multiple is false
    if (qtype === "MultipleChoice" && questionData?.options?.multiple === false) {
      return "Single Choice";
    }
    
    return match.text;
  }
  const questionText = getQuestionText(data.type, data);
  useEffect(() => {
    onCheckboxChenge && onCheckboxChenge();
  }, [isSelected]);
  return (
    <div className="box_gen p-6 relative" style={{ zIndex: 1 }}>
      {/* <QuestionHeader
        questionText={data.title}
        callbackMethod={handleSelection}
        qSelected={isSelected}
        onEditClick={() => {
          onEdit();
        }}
      ></QuestionHeader> */}

     

      {/* Badge, Heading, and Checkbox Row */}
      <div
        className={`flex items-center space-x-4 ${
          canEdit ? 'cursor-pointer hover:bg-gray-50' : 'cursor-not-allowed opacity-75'
        }`}
        onClick={() => {
          // Always call onEdit callback if provided - let parent handle navigation and permissions
          if (onEdit) {
            onEdit();
          } else if (canEdit) {
            // Fallback: navigate directly if no callback provided
            router.push(`/dashboard/questions/${data.slug}`);
          }
        }}
        title={!canEdit ? "You don't have permission to edit this question. Only the creator or super admin can edit." : stripTags(data?.title)}
      >
        <div className="bg-gray-500 text-white rounded-full text-sm h-8 px-5 flex items-center justify-center">{data?.id}</div>
        <h2
          style={{
            overflowWrap: "anywhere",
            display: "-webkit-Box",
            WebkitLineClamp: "2",
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            textOverflow: "ellipsis"
          }}
          className="ldb_heading pr-5 truncate max-w-[350px] whitespace-nowrap overflow-hidden"
          title={stripTags(data?.title)}
        >
          {stripTags(data?.title)}
        </h2>
        <div className="ml-auto flex items-center relative z-0">
          <input
            type="checkbox"
            className="w-5 h-5 cursor-pointer relative z-0"
            checked={isSelected}
            onChange={(e) => {
              e.stopPropagation();
              handleSelection(e.target.checked);
            }}
            onClick={(e) => {
              e.stopPropagation();
            }}
          />
        </div>
      </div>
      {/* Grid Section */}
      <div className="ldb_block_inner grid grid-cols-2  md:grid-cols-2 lg:grid-cols-3 gap-2 mt-6">
        <div className="ldb_block_inner_block">
          <p className="ldb_block_inner_sub">Type</p>
          <p>{questionText}</p>
        </div>
        <div className="ldb_block_inner_block">
          <p className="ldb_block_inner_sub">Language</p>
          {/* { const newString = row.available_languages.join(", ").toUpperCase()} */}
          <p className="ldb_block_inner_main">{data?.available_languages.join(", ").toUpperCase()}</p>
        </div>
        <div className="ldb_block_inner_block">
          <p className="ldb_block_inner_sub">Tags</p>
          <div className="tags_ar flex flex-wrap gap-1 overflow-hidden">
            {data?.tags?.map((tag, i) => (
              <span
                key={"tag " + i}
                className="text-xs bg-[#00847E] text-white px-2 py-1 rounded-full whitespace-nowrap truncate max-w-[80px]"
                style={{ display: "inline-block" }}
                title={tag}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
