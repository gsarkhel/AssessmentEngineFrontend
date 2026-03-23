"use client";
import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";

export default function CustomSelectDropdown({
  options = [],
  value = "",
  onChange,
  placeholder = "Select an option",
  className = "",
  disabled = false,
  name = "",
  position = "down",
  forceDirection = null, // "up", "down", or null/undefined for auto
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);
  const dropdownListRef = useRef(null);
  const optionClickedRef = useRef(false);

  // Find the selected option label
  const selectedOption = options.find((opt) => opt.value === value || opt.code === value);
  const displayText = selectedOption ? selectedOption.label || selectedOption.name : placeholder;

  // Calculate dropdown position for portal rendering
  const [dropdownPosition, setDropdownPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 200,
    height: 200,
    direction: position || "down",
  });
  const [insideModal, setInsideModal] = useState(false);
  const modalContainerRef = useRef(null);

  // Function to find modal container
  const findModalContainer = useCallback(() => {
    if (!buttonRef.current || typeof document === 'undefined') return null;
    
    // First, try to find the modal overlay (id="modal")
    let modalOverlay = null;
    let element = buttonRef.current.parentElement;
    while (element && typeof document !== 'undefined' && element !== document.body) {
      if (element.id === 'modal') {
        modalOverlay = element;
        break;
      }
      element = element.parentElement;
    }
    
    // If we found the modal overlay, find the actual modal content box (white background)
    // It's typically the first child with bg-white or rounded-lg class
    if (modalOverlay) {
      const modalBox = modalOverlay.querySelector('.bg-white, [class*="rounded-lg"]');
      if (modalBox) {
        return modalBox;
      }
      // Fallback to modal overlay if no box found
      return modalOverlay;
    }
    
    // Fallback: search for high z-index or overflow containers
    element = buttonRef.current.parentElement;
    while (element && typeof document !== 'undefined' && element !== document.body) {
      if (typeof window === 'undefined') break;
      const style = window.getComputedStyle(element);
      const hasOverflow = style.overflow === 'auto' || style.overflow === 'scroll' || style.overflowY === 'auto' || style.overflowY === 'scroll';
      const hasHighZIndex = parseInt(style.zIndex) > 1000;
      
      if (element.classList.contains('modal') || 
          hasHighZIndex ||
          (hasOverflow && element.scrollHeight > element.clientHeight)) {
        return element;
      }
      element = element.parentElement;
    }
    return null;
  }, []);

  // Function to update dropdown position
  const updateDropdownPosition = useCallback(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!buttonRef.current) return;
    
    const buttonRect = buttonRef.current.getBoundingClientRect();
    
    // Find modal container
    const modalContainer = findModalContainer();
    const isModal = modalContainer !== null;
    
    if (modalContainerRef.current !== modalContainer) {
      modalContainerRef.current = modalContainer;
    }
    
    setInsideModal(isModal);
    
    // Minimum height required to show dropdown (at least 2-3 options visible)
    const MIN_DROPDOWN_HEIGHT = 100;
    // Maximum height for dropdown
    const maxDropdownHeight = 200;
    
    // For fixed positioning (modals), use viewport coordinates directly
    // The getBoundingClientRect() already accounts for scroll position
    if (isModal && modalContainer) {
        const modalRect = modalContainer.getBoundingClientRect();
        let dropdownWidth = buttonRect.width;
        const padding = 8; // Small padding from edges
        
        // Calculate initial position
        let left = buttonRect.left;
        let top = buttonRect.bottom;
        
        // Calculate available space
        const availableWidth = modalRect.right - modalRect.left - (padding * 2);
        
        // Adjust width if dropdown is wider than available space
        if (dropdownWidth > availableWidth) {
          dropdownWidth = Math.max(120, availableWidth); // Minimum width of 120px
        }
        
        // Check right boundary overflow
        const rightEdge = left + dropdownWidth;
        const modalRightEdge = modalRect.right - padding;
        if (rightEdge > modalRightEdge) {
          // Adjust left position to keep dropdown within modal
          left = modalRightEdge - dropdownWidth;
          // Ensure it doesn't go too far left (past modal left edge)
          if (left < modalRect.left + padding) {
            left = modalRect.left + padding;
            // If still overflowing, reduce width to fit
            const maxWidth = modalRect.right - left - padding;
            if (maxWidth < dropdownWidth) {
              dropdownWidth = Math.max(120, maxWidth);
            }
          }
        }
        
        // Check left boundary overflow
        if (left < modalRect.left + padding) {
          left = modalRect.left + padding;
          // Adjust width if needed
          const maxWidth = modalRect.right - left - padding;
          if (maxWidth < dropdownWidth) {
            dropdownWidth = Math.max(120, maxWidth);
          }
        }
        
        // Get viewport dimensions for portal rendering constraints
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        const viewportTop = 0;
        const viewportBottom = viewportHeight;
        const viewportLeft = 0;
        const viewportRight = viewportWidth;
        // Increase padding on mobile for better spacing
        const isMobile = viewportWidth <= 767;
        const viewportPadding = isMobile ? 12 : 8;
        
        // Ensure dropdown doesn't overflow viewport horizontally
        if (left < viewportLeft + viewportPadding) {
          left = viewportLeft + viewportPadding;
        }
        if (left + dropdownWidth > viewportRight - viewportPadding) {
          const maxWidth = viewportRight - left - viewportPadding;
          if (maxWidth < 120) {
            // Not enough width, close dropdown
            setIsOpen(false);
            return;
          }
          dropdownWidth = Math.max(120, maxWidth);
        }
        
        const spaceBelowModal = modalRect.bottom - buttonRect.bottom - padding;
        const spaceBelowViewport = viewportBottom - buttonRect.bottom - viewportPadding;
        const spaceBelow = Math.min(spaceBelowModal, spaceBelowViewport);

        const spaceAboveModal = buttonRect.top - modalRect.top - padding;
        const spaceAboveViewport = buttonRect.top - viewportTop - viewportPadding;
        const spaceAbove = Math.min(spaceAboveModal, spaceAboveViewport);

        let openDirection = "down";
        let availableSpace = spaceBelow;

        // If forceDirection is set, use it regardless of available space
        if (forceDirection === "up" || forceDirection === "down") {
          openDirection = forceDirection;
          availableSpace = forceDirection === "down" ? spaceBelow : spaceAbove;
        } else {
          // Auto-calculate direction based on available space
          if (spaceBelow < MIN_DROPDOWN_HEIGHT && spaceAbove > spaceBelow) {
            openDirection = "up";
            availableSpace = spaceAbove;
          } else if (spaceBelow >= MIN_DROPDOWN_HEIGHT) {
            openDirection = "down";
            availableSpace = spaceBelow;
          } else if (spaceAbove >= MIN_DROPDOWN_HEIGHT) {
            openDirection = "up";
            availableSpace = spaceAbove;
          }
        }

        if (availableSpace < 50) {
          setIsOpen(false);
          return;
        }

        let dropdownHeight = Math.min(maxDropdownHeight, availableSpace);
        if (availableSpace >= MIN_DROPDOWN_HEIGHT) {
          dropdownHeight = Math.max(MIN_DROPDOWN_HEIGHT, dropdownHeight);
        }

        if (openDirection === "down") {
          top = buttonRect.bottom;
          const bottomEdge = top + dropdownHeight;
          if (bottomEdge > modalRect.bottom - padding) {
            dropdownHeight = Math.max(
              Math.min(maxDropdownHeight, modalRect.bottom - padding - top),
              Math.min(dropdownHeight, modalRect.bottom - padding - top)
            );
          }

          const viewportMaxHeight = viewportBottom - top - viewportPadding;
          dropdownHeight = Math.min(dropdownHeight, viewportMaxHeight);

          if (dropdownHeight < 50) {
            setIsOpen(false);
            return;
          }
        } else {
          const desiredTop = buttonRect.top - dropdownHeight;
          const minTop = Math.max(modalRect.top + padding, viewportTop + viewportPadding);
          if (desiredTop < minTop) {
            dropdownHeight = Math.min(dropdownHeight, buttonRect.top - minTop);
          }
          top = Math.max(desiredTop, minTop);
          dropdownHeight = Math.min(dropdownHeight, buttonRect.top - top);

          if (dropdownHeight < 50) {
            setIsOpen(false);
            return;
          }
        }

        setDropdownPosition({
          top: top,
          left: left,
          width: dropdownWidth,
          maxHeight: dropdownHeight,
          height: dropdownHeight,
          direction: openDirection,
        });
      } else {
        const viewportHeight = window.innerHeight;
        const viewportWidth = window.innerWidth;
        // Increase padding on mobile for better spacing
        const isMobile = viewportWidth <= 767;
        const viewportPadding = isMobile ? 12 : 8;

        let openDirection = "down";
        const spaceBelow = viewportHeight - buttonRect.bottom - viewportPadding;
        const spaceAbove = buttonRect.top - viewportPadding;

        // If forceDirection is set, use it regardless of available space
        if (forceDirection === "up" || forceDirection === "down") {
          openDirection = forceDirection;
        } else {
          // Auto-calculate direction based on available space
          if (spaceBelow < MIN_DROPDOWN_HEIGHT && spaceAbove > spaceBelow) {
            openDirection = "up";
          } else if (spaceAbove >= MIN_DROPDOWN_HEIGHT && spaceAbove > spaceBelow) {
            openDirection = "up";
          }
        }

        const availableSpace =
          openDirection === "down" ? spaceBelow : spaceAbove;

        if (availableSpace < 50) {
          setIsOpen(false);
          return;
        }

        const dropdownHeight = Math.min(
          maxDropdownHeight,
          availableSpace >= MIN_DROPDOWN_HEIGHT
            ? Math.max(MIN_DROPDOWN_HEIGHT, availableSpace)
            : availableSpace
        );

        setDropdownPosition({
          top:
            openDirection === "down"
              ? buttonRect.bottom + (typeof window !== 'undefined' ? window.scrollY : 0)
              : buttonRect.top + (typeof window !== 'undefined' ? window.scrollY : 0) - dropdownHeight,
          left: buttonRect.left + (typeof window !== 'undefined' ? window.scrollX : 0),
          width: buttonRect.width,
          maxHeight: dropdownHeight,
          height: dropdownHeight,
          direction: openDirection,
        });
      }
  }, [findModalContainer, forceDirection]);

  // Update dropdown position when opening
  useEffect(() => {
    if (isOpen) {
      updateDropdownPosition();
      
      // Also update position on window resize
      if (typeof window === 'undefined') return;
      
      const handleResize = () => {
        updateDropdownPosition();
      };
      
      window.addEventListener('resize', handleResize);
      
      return () => {
        if (typeof window !== 'undefined') {
          window.removeEventListener('resize', handleResize);
        }
      };
    }
  }, [isOpen, updateDropdownPosition]);

  // Close dropdown on scroll (only if scrolling outside the dropdown)
  useEffect(() => {
    if (!isOpen) return;

    const handleScroll = (event) => {
      // Don't close if scrolling inside the dropdown list itself
      const scrollTarget = event.target;
      const isScrollingInsideDropdown = (
        dropdownListRef.current && 
        (dropdownListRef.current === scrollTarget || dropdownListRef.current.contains(scrollTarget))
      );
      
      // Only close if scrolling outside the dropdown
      if (!isScrollingInsideDropdown) {
        // For modals, close the dropdown immediately when modal scrolls
        // This prevents the dropdown from appearing "stuck" within modal boundaries
        if (insideModal) {
          setIsOpen(false);
        } else {
          // For absolute positioning, close on window scroll to prevent misalignment
          setIsOpen(false);
        }
      }
    };

    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    
    // Listen to scroll events on window (but not capture phase to allow dropdown scroll)
    window.addEventListener('scroll', handleScroll, false);
    
    // Also listen to scroll on the button's scrollable ancestors
    const elementsToCleanup = [];
    let element = buttonRef.current?.parentElement;
    while (element && typeof document !== 'undefined' && element !== document.body) {
      const style = window.getComputedStyle(element);
      const hasOverflow = style.overflow === 'auto' || style.overflow === 'scroll' || 
                         style.overflowY === 'auto' || style.overflowY === 'scroll';
      
      // Don't listen to scroll on the dropdown list itself
      if ((hasOverflow || element.scrollHeight > element.clientHeight) && 
          element !== dropdownListRef.current) {
        element.addEventListener('scroll', handleScroll, false);
        elementsToCleanup.push(element);
      }
      element = element.parentElement;
    }

    // Specifically listen to modal container scroll if it exists
    const modalContainer = findModalContainer();
    if (modalContainer && modalContainer !== dropdownListRef.current) {
      modalContainer.addEventListener('scroll', handleScroll, false);
      elementsToCleanup.push(modalContainer);
    }

    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('scroll', handleScroll, false);
      }
      
      // Clean up scroll listeners on parent elements
      elementsToCleanup.forEach(el => {
        if (el && el.removeEventListener) {
          el.removeEventListener('scroll', handleScroll, false);
        }
      });
    };
  }, [isOpen, findModalContainer, insideModal]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      // If an option was just clicked, skip this handler
      if (optionClickedRef.current) {
        return;
      }
      
      // Check if click is inside button or dropdown list using refs
      const clickedInsideButton = buttonRef.current && buttonRef.current.contains(event.target);
      const clickedInsideList = dropdownListRef.current && dropdownListRef.current.contains(event.target);
      
      // Also check using composedPath to handle portal rendering cases
      // This is important when dropdown is rendered in document.body via portal
      const path = event.composedPath ? event.composedPath() : [];
      const clickedInDropdownPath = path.some(node => 
        node === dropdownListRef.current || node === buttonRef.current
      );
      
      // Only close if clicked outside both button and list
      if (!clickedInsideButton && !clickedInsideList && !clickedInDropdownPath) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      // Use a small delay to ensure option clicks register first
      // This gives the option's onClick handler time to set the flag and stop propagation
      if (typeof document !== 'undefined') {
        const timeoutId = setTimeout(() => {
          document.addEventListener("click", handleClickOutside, false);
          document.addEventListener("mousedown", handleClickOutside, false);
        }, 0);
        
        return () => {
          clearTimeout(timeoutId);
          document.removeEventListener("click", handleClickOutside, false);
          document.removeEventListener("mousedown", handleClickOutside, false);
        };
      }
    }
  }, [isOpen]);

  const handleOptionClick = (option, event) => {
    // Prevent event from bubbling to document click handler
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    
    // Mark that an option was clicked to prevent outside click handler from firing
    optionClickedRef.current = true;
    
    // Extract option value - support both value and code properties
    const optionValue = option.value !== undefined ? option.value : (option.code !== undefined ? option.code : null);
    
    // Only proceed if we have a valid value (null or undefined means no value)
    if (optionValue === null || optionValue === undefined) {
      console.warn('CustomSelectDropdown: Option has no value or code:', option);
      return;
    }
    
    // Call onChange synchronously to update the parent component's state immediately
    if (onChange && typeof onChange === 'function') {
      try {
        onChange({ target: { name: name, value: optionValue } });
      } catch (error) {
        console.error('CustomSelectDropdown: Error calling onChange:', error);
      }
    }
    
    // Close dropdown immediately
    setIsOpen(false);
    
    // Reset flag after a short delay to ensure click outside handler doesn't interfere
    setTimeout(() => {
      optionClickedRef.current = false;
    }, 150);
  };

  // Handle blur event to close dropdown when focus is lost
  const handleBlur = useCallback((e) => {
    // Use setTimeout to allow click events on dropdown options to fire first
    // Check if the new focused element is within our dropdown
    setTimeout(() => {
      // Don't close if dropdown is already closed (prevents race conditions)
      if (!isOpen) return;
      
      // Don't close if an option was just clicked
      if (optionClickedRef.current) {
        return;
      }
      
      const activeElement = typeof document !== 'undefined' ? document.activeElement : null;
      const relatedTarget = e.relatedTarget;
      
      // Don't close if focus moved to dropdown list or if clicking inside
      const focusInDropdown = (
        (dropdownRef.current && dropdownRef.current.contains(activeElement)) ||
        (dropdownListRef.current && dropdownListRef.current.contains(activeElement)) ||
        (relatedTarget && (
          (dropdownListRef.current && dropdownListRef.current.contains(relatedTarget)) ||
          (dropdownRef.current && dropdownRef.current.contains(relatedTarget))
        ))
      );
      
      // Close if focus is not in dropdown
      if (!focusInDropdown) {
        setIsOpen(false);
      }
    }, 150);
  }, [isOpen]);

  // Close dropdown when window loses focus (e.g., user clicks outside browser)
  useEffect(() => {
    if (!isOpen) return;

    if (typeof window === 'undefined') return;
    
    const handleWindowBlur = () => {
      setIsOpen(false);
    };

    window.addEventListener('blur', handleWindowBlur);
    
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('blur', handleWindowBlur);
      }
    };
  }, [isOpen]);

  // Close dropdown on Escape key press
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        // Return focus to button
        if (buttonRef.current) {
          buttonRef.current.focus();
        }
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('keydown', handleKeyDown);
      
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [isOpen]);

  // Close dropdown when focus moves outside (using focusout event for better detection)
  useEffect(() => {
    if (!isOpen) return;

    const handleFocusOut = (e) => {
      // Don't close if an option was just clicked
      if (optionClickedRef.current) {
        return;
      }

      // Check if focus is moving to an element within the dropdown
      const relatedTarget = e.relatedTarget;
      const isFocusMovingWithinDropdown = (
        relatedTarget &&
        (
          (dropdownRef.current && dropdownRef.current.contains(relatedTarget)) ||
          (dropdownListRef.current && dropdownListRef.current.contains(relatedTarget))
        )
      );

      // Only proceed if focus is moving outside
      if (!isFocusMovingWithinDropdown) {
        // Small delay to allow for focus transitions and check actual focus state
        setTimeout(() => {
          // Check if dropdown is still open (prevents race conditions)
          if (!isOpen) return;
          
          // Don't close if an option was just clicked during the delay
          if (optionClickedRef.current) {
            return;
          }

          const activeElement = typeof document !== 'undefined' ? document.activeElement : null;
          const stillOutside = (
            (!dropdownRef.current || !dropdownRef.current.contains(activeElement)) &&
            (!dropdownListRef.current || !dropdownListRef.current.contains(activeElement))
          );
          
          if (stillOutside) {
            setIsOpen(false);
          }
        }, 100);
      }
    };

    const button = buttonRef.current;
    const list = dropdownListRef.current;
    
    if (button) {
      button.addEventListener('focusout', handleFocusOut);
    }
    if (list) {
      list.addEventListener('focusout', handleFocusOut);
    }

    return () => {
      if (button) {
        button.removeEventListener('focusout', handleFocusOut);
      }
      if (list) {
        list.removeEventListener('focusout', handleFocusOut);
      }
    };
  }, [isOpen]);


  return (
    <div ref={dropdownRef} className={`relative ${className}`} style={{ overflow: 'visible', zIndex: 'inherit' }}>
      {/* Select Button - styled exactly like native select */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onBlur={(e) => {
          // Don't handle blur if an option was just clicked
          if (optionClickedRef.current) {
            return;
          }
          
          // Only handle blur if we're not clicking on a dropdown option
          // Check if the related target is the dropdown list
          const relatedTarget = e.relatedTarget;
          const isClickingInDropdown = (
            relatedTarget && 
            dropdownListRef.current && 
            dropdownListRef.current.contains(relatedTarget)
          );
          
          if (!isClickingInDropdown) {
            handleBlur(e);
          }
        }}
        disabled={disabled}
        className={`relative block w-full px-4 py-2 pr-8 text-sm border border-gray-300 appearance-none bg-white text-gray-700 focus:outline-none thinfont text-left rounded-xl custom-select-dropdown-button`}
        style={{ 
          boxSizing: 'border-box',
          WebkitAppearance: 'none',
          MozAppearance: 'none',
          appearance: 'none',
          overflow: 'visible',
          borderWidth: '1px',
          borderStyle: 'solid',
          borderColor: '#d1d5db',
          cursor: disabled ? 'not-allowed' : 'pointer',
          borderBottomLeftRadius: isOpen
            ? dropdownPosition.direction === "down"
              ? "0"
              : "0.75rem"
            : "0.75rem",
          borderBottomRightRadius: isOpen
            ? dropdownPosition.direction === "down"
              ? "0"
              : "0.75rem"
            : "0.75rem",
          borderTopLeftRadius: isOpen
            ? dropdownPosition.direction === "up"
              ? "0"
              : "0.75rem"
            : "0.75rem",
          borderTopRightRadius: isOpen
            ? dropdownPosition.direction === "up"
              ? "0"
              : "0.75rem"
            : "0.75rem"
        }}
      >
        <span className="block truncate">{displayText}</span>
        <i className="fas fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"></i>
      </button>

      {/* Dropdown Options List - use portal for modals, absolute for regular contexts */}
      {isOpen && (() => {
        const dropdownContent = (
          <div
            ref={dropdownListRef}
            onMouseDown={(e) => {
              // Prevent mousedown from triggering blur on button and outside click handler
              // stopPropagation prevents the event from reaching the button's blur handler
              // but doesn't interfere with scrolling (unlike preventDefault)
              e.stopPropagation();
              // If clicking on the dropdown container (not an option), don't mark as option click
              // Only mark if clicking directly on an option element
              if (e.target !== e.currentTarget) {
                optionClickedRef.current = true;
              }
            }}
            className={`bg-white border-gray-300 shadow-lg ${
              dropdownPosition.direction === "down"
                ? "border-x border-b rounded-b-xl"
                : "border-x border-t rounded-t-xl"
            }`}
            style={{
              boxSizing: 'border-box',
              borderTopWidth: dropdownPosition.direction === "down" ? '0px' : '1px',
              borderRightWidth: '1px',
              borderBottomWidth: dropdownPosition.direction === "down" ? '1px' : '0px',
              borderLeftWidth: '1px',
              borderStyle: 'solid',
              borderColor: '#d1d5db',
              borderRadius:
                dropdownPosition.direction === "down"
                  ? '0 0 0.75rem 0.75rem'
                  : '0.75rem 0.75rem 0 0',
              maxHeight: `${dropdownPosition.maxHeight || 200}px`,
              overflowY: 'auto',
              overflowX: 'hidden',
              zIndex: 99999, // Very high z-index to ensure dropdown appears above all elements including checkboxes
              position: insideModal ? 'fixed' : 'absolute',
              top: insideModal
                ? `${dropdownPosition.top}px`
                : dropdownPosition.direction === "down"
                  ? '100%'
                  : 'auto',
              bottom: !insideModal && dropdownPosition.direction === "up" ? '100%' : 'auto',
              left: insideModal ? `${dropdownPosition.left}px` : '0',
              width: insideModal ? `${dropdownPosition.width}px` : '100%',
              // Ensure dropdown doesn't extend beyond viewport boundaries
              ...(insideModal ? {
                maxWidth: 'calc(100vw - 24px)'
              } : {})
            }}
          >
            {options.map((option, index) => {
              const optionValue = option.value || option.code;
              const optionLabel = option.label || option.name;
              const isSelected = optionValue === value;

              return (
                <div
                  key={index}
                  onMouseDown={(e) => {
                    // Prevent mousedown from triggering blur on button and set flag early
                    e.stopPropagation();
                    e.preventDefault();
                    // Set flag early to prevent click outside handler from firing
                    optionClickedRef.current = true;
                  }}
                  onClick={(e) => {
                    // Handle click event - more reliable than mousedown for selection
                    e.stopPropagation();
                    e.preventDefault();
                    handleOptionClick(option, e);
                  }}
                  onTouchStart={(e) => {
                    // Handle touch events for mobile devices
                    e.stopPropagation();
                    e.preventDefault();
                    optionClickedRef.current = true;
                    handleOptionClick(option, e);
                  }}
                  className={`px-4 py-2 cursor-pointer text-sm text-gray-700 thinfont custom-select-dropdown-option ${isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'} ${index === options.length - 1 ? 'rounded-b-xl' : ''}`}
                  style={{ userSelect: 'none' }}
                >
                  {optionLabel}
                </div>
              );
            })}
          </div>
        );

        // Always use portal when dropdown is open to ensure it appears above all elements
        // This prevents overlap with checkboxes and other elements in grid view
        if (typeof document !== 'undefined') {
          // For portal rendering, always use fixed positioning with viewport coordinates
          const buttonRect = buttonRef.current?.getBoundingClientRect();
          const finalStyle = {
            ...dropdownContent.props.style,
            position: 'fixed',
            top: insideModal 
              ? `${dropdownPosition.top}px`
              : dropdownPosition.direction === "down"
                ? `${buttonRect?.bottom || 0}px`
                : `${(buttonRect?.top || 0) - dropdownPosition.height}px`,
            left: insideModal 
              ? `${dropdownPosition.left}px`
              : `${buttonRect?.left || 0}px`,
            width: insideModal 
              ? `${dropdownPosition.width}px`
              : `${buttonRect?.width || 0}px`,
          };
          
          const portalContent = React.cloneElement(dropdownContent, { style: finalStyle });
          if (typeof document !== 'undefined' && document.body) {
            return createPortal(portalContent, document.body);
          }
          return dropdownContent;
        }

        // Fallback: Regular absolute positioning (shouldn't reach here in normal cases)
        return dropdownContent;
      })()}
    </div>
  );
}

