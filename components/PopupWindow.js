import { useModal } from "@/lib/ModalProvider";
import React, { useEffect } from "react";
const PopupWindow = () => {
  const { isOpen, modalContent } = useModal();

  // Disable body scroll when modal is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    
    if (isOpen) {
      // Prevent scrolling on body and html
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      // Also add class for any CSS that might depend on it
      document.body.classList.add("overflow-hidden");
    } else {
      // Restore scrolling
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      document.body.classList.remove("overflow-hidden");
    }

    // Cleanup when component unmounts
    return () => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
        document.body.classList.remove("overflow-hidden");
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div 
      id="modal" 
      className="fixed inset-0 z-[9999] bg-black/50 flex items-center justify-center p-4 overflow-hidden"
      onClick={(e) => {
        // Close modal when clicking backdrop
        if (e.target.id === "modal") {
          // This will be handled by the modal's close button
        }
      }}
    >
      {/* Modal Box */}
      <div className="bg-white rounded-lg shadow-lg overflow-hidden flex flex-col w-auto min-w-[320px] max-w-6xl max-h-[90vh]">
        {/* Modal Body - Only this should scroll */}
        <div className="p-6 overflow-y-auto flex-1 min-h-0">
          {modalContent}
        </div>
      </div>
    </div>
  );
};

export default PopupWindow;
