import Button from "@/components/Button";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ToggleButton from "@/components/ToggleButton";
import { useEffect } from "react";

/**
 * InfoCard - Displays a summary card for a dashboard item (e.g., question or assessment)
 *
 * Props:
 * - data: Main data object for the card
 * - id: Unique identifier
 * - subHeaderdata: Array of subheader labels
 * - buttonClicked: (unused, can be removed if not needed)
 * - isSelected: Checkbox state
 * - onCheckboxChenge: Callback for checkbox toggle
 * - tcount: Tag/count value
 * - titleLink: Optional custom link for title click
 * - lcount: Language count fallback
 * - onToggle: Callback for toggle button
 * - activeState, toggleState: Toggle button states
 * - toggleButton: Show/hide toggle button
 */
export default function InfoCard({
  data,
  id,
  subHeaderdata,
  buttonClicked,
  isSelected,
  onCheckboxChenge,
  tcount = null,
  titleLink = null,
  lcount,
  onToggle,
  activeState,
  toggleState,
  onTitleClicked,
  isCheckBox,
  toggleButton = false,
  disabled = false,
  renderLanguages,
  toggleTooltip,
  canEdit = true,
}) {
  const router = useRouter();
  
  // Convert status to boolean, handling both string and boolean formats
  // Use toggleState prop if provided, otherwise use data.status
  const getToggleState = () => {
    if (toggleState !== undefined) {
      // If toggleState is provided, use it directly
      return typeof toggleState === 'string' 
        ? toggleState === 'active' 
        : toggleState;
    }
    // Otherwise, read from data.status and convert
    let status = data?.status;
    if (typeof status === 'string') {
      return status === 'active';
    }
    return status === true;
  };
  
  const currentToggleState = getToggleState();

  // Handle checkbox selection - only allow if canEdit is true
  const handleSelection = (value) => {
    if (!canEdit) {
      return; // Prevent selection if not editable
    }
    onCheckboxChenge(value, data);
  };
  const emptyCount = subHeaderdata.filter((v) => v === "").length;


  return (
    <div
      key={data.title}
      className="list_dashboard_block relative p-4 bg-white rounded-md shadow"
    >
      {/* Top Row: Badge, Title, and Checkbox (aligned and spaced) */}
      <div className="flex items-center justify-between">
        {/* Title and Badge (flex-1, min-w-0 for ellipsis) */}
        <div
          className={`flex items-center space-x-4 flex-1 min-w-0 ${
            canEdit ? 'cursor-pointer hover:bg-gray-50' : 'cursor-not-allowed opacity-75'
          }`}
          onClick={() => {
            if (!canEdit) {
              // If canEdit is false, call onTitleClicked if provided to show notification
              if (onTitleClicked) {
                onTitleClicked(data.id, data.slug);
              }
              return;
            }
            if(onTitleClicked){
                onTitleClicked(data.id, data.slug)
            }
            else{
              if (titleLink) {
                router.push(titleLink);
              } else {
                router.push(`/dashboard/questions/list/${data.id}/${data.slug}`);
              }
            }
          }}
          title={!canEdit ? "You don't have permission to edit this question bank. Only the creator or super admin can edit." : (data?.name ? data?.name : data?.title)}
        >
          {/* Badge */}
          <div className="bg-gray-500 text-white rounded-full text-sm h-8 px-5 flex items-center justify-center flex-shrink-0">
            {data?.id}
          </div>
          {/* Title (truncated, never overlaps checkbox) */}
          <div className="flex-1 min-w-0">
            <h2
              className={`ldb_heading break-all text-sm block max-w-[180px] md:max-w-[210px] truncate ${
                !canEdit ? 'text-gray-500' : ''
              }`}
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                display: "block",
              }}
              title={data?.name ? data?.name : data?.title}
            >
              {data?.name ? data?.name : data?.title}
            </h2>
          </div>
        </div>
        {/* Checkbox (flex-none, always right-aligned and vertically centered) */}
        <div className="flex items-center ml-4">
        {isCheckBox && <input
            type="checkbox"
            className={canEdit ? "cursor-pointer w-5 h-5 align-middle" : "cursor-not-allowed opacity-50 w-5 h-5 align-middle"}
            checked={isSelected}
            disabled={!canEdit}
            onChange={(e) => handleSelection(e.target.checked)}
            title={!canEdit ? "You don't have permission to select this OJT Task List" : ""}
          />}
        </div>
      </div>

      {/* Grid Section: Subheaders, language, tags */}
      {(() => {
        // Check if only language and status are present (creator and tags are empty)
        const onlyLanguageAndStatus = 
          subHeaderdata[0] === "" && 
          subHeaderdata[1] !== "" && 
          subHeaderdata[2] === "" && 
          toggleButton;

        // If only language and status, render with status right-aligned
        if (onlyLanguageAndStatus) {
          return (
            <div className="ldb_block_inner flex items-start justify-between mt-6">
              <div className="ldb_block_inner_block flex flex-col justify-center">
                <p className="ldb_block_inner_sub">{subHeaderdata[1]}</p>
                <div className="ldb_block_inner_main uppercase">
                  {renderLanguages 
                    ? renderLanguages(data?.languages) 
                    : data?.languages 
                      ? data?.languages.map((l) => l.code).join(", ") 
                      : lcount}
                </div>
              </div>
              <div className="ldb_block_inner_block flex flex-col justify-center items-end">
                <p className="ldb_block_inner_sub">Status</p>
                <div className="flex items-start justify-end">
                  <ToggleButton
                    id={"toggle_" + id}
                    key={"toggle_" + id}
                    text={""}
                    onToggle={(value, state) => onToggle(value, state)}
                    toggleState={currentToggleState}
                    disabled={disabled}
                    tooltip={toggleTooltip}
                  />
                </div>
              </div>
            </div>
          );
        }

        // Count how many subHeaderdata values are empty
        // Prepare the subheader blocks
        const subheaderBlocks = [
          subHeaderdata[0] !== "" ? (
            <div className="ldb_block_inner_block flex flex-col justify-center" key="creator">
              <p className="ldb_block_inner_sub">{subHeaderdata[0]}</p>
              <p className="ldb_block_inner_main">{data?.creator?.name}</p>
            </div>
          ) : null,
          subHeaderdata[1] !== "" ? (
            <div className="ldb_block_inner_block flex flex-col justify-center" key="languages">
              <p className="ldb_block_inner_sub">{subHeaderdata[1]}</p>
              <div className="ldb_block_inner_main uppercase">
                {renderLanguages 
                  ? renderLanguages(data?.languages) 
                  : data?.languages 
                    ? data?.languages.map((l) => l.code).join(", ") 
                    : lcount}
              </div>
            </div>
          ) : null,
          subHeaderdata[2] !== "" ? (
            <div className="ldb_block_inner_block flex flex-col justify-center" key="tags">
              <p className="ldb_block_inner_sub">{subHeaderdata[2]}</p>
              <div className="tags_ar">{tcount}</div>
            </div>
          ) : null,
        ];

        // If more than 1 subheader is empty, align the toggle button with the other subheaders
        if (emptyCount >= 1 && toggleButton) {
          console.log("emptyCount ", emptyCount)

          // Find the first non-empty subheader index to align the toggle button
          const firstNonEmptyIndex = subHeaderdata.findIndex((v) => v !== "");
          // Insert the toggle button at the correct position
          const toggleBlock = (
            <div className="ldb_block_inner_block flex flex-col justify-center" key="toggle">
              <p className="ldb_block_inner_sub">Status</p>
              <div className="flex items-start justify-start">
                <ToggleButton
                  id={"toggle_" + id}
                  key={"toggle_" + id}
                  text={""}
                  onToggle={(value, state) => onToggle(value, state)}
                  toggleState={currentToggleState}
                  disabled={disabled}
                  tooltip={toggleTooltip}
                />
              </div>
            </div>
          );
          // Insert toggleBlock at the first available (non-empty) position, or at the end if all are empty
          let blocks = [...subheaderBlocks];
          if (firstNonEmptyIndex !== -1) {
            blocks.splice(firstNonEmptyIndex + 1, 0, toggleBlock);
          } else {
            blocks.push(toggleBlock);
          }
          return (
            <div className="ldb_block_inner grid grid-cols-3 gap-2 mt-6 items-center" style={{alignItems: "flex-start"}}>
              {blocks}
            </div>
          );
        } else {
          // Default: just render the subheaders as before
          return (
            <div className="ldb_block_inner grid grid-cols-3 gap-2 mt-6 items-center" style={{alignItems: "flex-start"}}>
              {subheaderBlocks}
            </div>
          );
        }
      })()}
      {/* Optional Toggle Button in a new row, left-aligned */}
      {emptyCount ==0 && toggleButton && (
        <div className="flex items-start mt-4">
          <p className="ldb_block_inner_sub mr-2 mb-0">Status</p>
          <div className="flex items-start">
            <ToggleButton
              id={"toggle_" + id}
              key={"toggle_" + id}
              text={""}
              onToggle={(value, state) => onToggle(value, state)}
              toggleState={currentToggleState}
              disabled={disabled}
              tooltip={toggleTooltip}
            />
          </div>
        </div>
      )}
    </div>
  );
}
 
