"use client";
import React, { useState, useEffect, useCallback, useRef } from "react";
import CustomSelectDropdown from "@/components/CustomSelectDropdown";

// Utility to safely render HTML content with proper formatting (same as QuestionPreviewRenderer)
const renderHtmlContent = (html) => {
  if (!html) return "";
  
  // Clean up common CKEditor artifacts while preserving formatting including lists
  // First, preserve list structures by temporarily replacing them
  const listPlaceholders = [];
  let cleanedHtml = html
    .replace(/&nbsp;/g, " ") // Replace &nbsp; with space
    .replace(/&amp;/g, "&") // Replace &amp; with &
    .replace(/&lt;/g, "<") // Replace &lt; with <
    .replace(/&gt;/g, ">") // Replace &gt; with >
    .replace(/&quot;/g, '"') // Replace &quot; with "
    .replace(/&#39;/g, "'") // Replace &#39; with '
    .replace(/<p><br><\/p>/g, '<br>') // Clean up empty paragraphs
    .replace(/<p><\/p>/g, '') // Remove completely empty paragraphs
  
  // Preserve list structures - temporarily replace lists with placeholders
  // Process from innermost to outermost by repeatedly matching and replacing
  let maxIterations = 10; // Prevent infinite loops
  let iteration = 0;
  
  while (iteration < maxIterations) {
    const listMatch = cleanedHtml.match(/(<ul[^>]*>[\s\S]*?<\/ul>|<ol[^>]*>[\s\S]*?<\/ol>)/i);
    if (!listMatch) break;
    
    const placeholder = `__LIST_PLACEHOLDER_${listPlaceholders.length}__`;
    listPlaceholders.push(listMatch[0]);
    cleanedHtml = cleanedHtml.replace(listMatch[0], placeholder);
    iteration++;
  }
  
  // Now clean up whitespace in non-list content
  cleanedHtml = cleanedHtml.replace(/\s+/g, " ").trim();
  
  // Restore list structures
  listPlaceholders.forEach((list, index) => {
    cleanedHtml = cleanedHtml.replace(`__LIST_PLACEHOLDER_${index}__`, list);
  });

  // Ensure hyperlinks are clickable and behave as expected in the modal preview
  // - Normalize hrefs that start with "www." to include protocol
  // - Add target="_blank" and rel="noopener noreferrer" for ALL links in descriptions
  // Match ALL anchor tags - simple and reliable pattern
  cleanedHtml = cleanedHtml.replace(/<a\s*([^>]*)>/gi, (match, attrs) => {
    // Extract href value - handle all quote styles and formats
    const hrefMatch = attrs.match(/href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rawHref = hrefMatch ? (hrefMatch[2] || hrefMatch[3] || hrefMatch[4] || '') : '';
    
    // Skip if no href found (anchor links without href)
    if (!rawHref) return match;

    // Normalize href starting with www.
    let normalizedHref = rawHref.trim();
    if (!/^https?:\/\//i.test(normalizedHref) && /^www\./i.test(normalizedHref)) {
      normalizedHref = `https://${normalizedHref}`;
    }

    // Start building updated attributes
    let updatedAttrs = attrs.trim();
    
    // Normalize href - replace existing href
    updatedAttrs = updatedAttrs.replace(/href\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, `href="${normalizedHref}"`);

    // Remove any existing target attribute completely (handle all quote styles)
    updatedAttrs = updatedAttrs.replace(/\s*target\s*=\s*"[^"]*"/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*target\s*=\s*'[^']*'/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*target\s*=\s*[^\s>]+/gi, '');
    
    // Remove any existing rel attribute completely (handle all quote styles)
    updatedAttrs = updatedAttrs.replace(/\s*rel\s*=\s*"[^"]*"/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*rel\s*=\s*'[^']*'/gi, '');
    updatedAttrs = updatedAttrs.replace(/\s*rel\s*=\s*[^\s>]+/gi, '');

    // Clean up extra spaces
    updatedAttrs = updatedAttrs.replace(/\s+/g, ' ').trim();

    // ALWAYS add target="_blank" and rel="noopener noreferrer" (we already removed any existing ones)
    updatedAttrs += ' target="_blank" rel="noopener noreferrer"';

    // Ensure visual style: blue color and reduced font size
    if (/style\s*=/i.test(updatedAttrs)) {
      updatedAttrs = updatedAttrs.replace(/style\s*=\s*("([^"]*)"|'([^']*)')/i, (m, q, d1, d2) => {
        const existing = (d1 || d2 || '').trim();
        const appended = `${existing}${existing && !existing.endsWith(';') ? ';' : ''} color:#2563eb; font-size:0.9em;`;
        return `style="${appended}"`;
      });
    } else {
      updatedAttrs += ' style="color:#2563eb; font-size:0.9em;"';
    }

    return `<a ${updatedAttrs}>`;
  });

  return cleanedHtml;
};

const DescriptionRenderer = ({ html }) => {
  const containerRef = useRef(null);
  const linkHandlersRef = useRef(new Map());
console.log(html, "------ html");
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Function to attach click handlers directly to each link (same as external links)
    const fixLinks = () => {
      const links = container.querySelectorAll("a[href]");
      console.log(links, "------ links");
      links.forEach((link) => {
        const href = link.getAttribute("href");
        if (!href || href.startsWith("#") || href.startsWith("javascript:")) {
          return;
        }

        // ALWAYS ensure target="_blank" and rel="noopener noreferrer" are set
        // Remove existing attributes first to avoid duplicates
        link.removeAttribute("target");
        link.removeAttribute("rel");
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
        console.log(links, "---afer added atttr --- links");

        // Remove existing handler if any
        const existingHandler = linkHandlersRef.current.get(link);
        if (existingHandler) {
          link.removeEventListener("click", existingHandler, true);
        }

        // Create click handler that forces new window (same behavior as external links)
        const handleLinkClick = (event) => {
          // Prevent default to ensure we control navigation
          event.preventDefault();
          event.stopPropagation();
          event.stopImmediatePropagation();
          
          // Open in new window/tab (same as external links)
          if (typeof window !== 'undefined') {
            window.open(href, "_blank", "noopener,noreferrer");
          }
        };

        // Store handler and attach it
        // linkHandlersRef.current.set(link, handleLinkClick);
        // link.addEventListener("click", handleLinkClick, true);
      });
    };

    // Fix links immediately
    fixLinks();

    // Also fix after a short delay to catch dynamically added content
    const timeoutId = setTimeout(fixLinks, 50);

    // Use MutationObserver to catch when links are added and fix them
    const observer = new MutationObserver(() => {
      fixLinks();
    });
    observer.observe(container, { childList: true, subtree: true });

    return () => {
      clearTimeout(timeoutId);
      observer.disconnect();
      // Clean up all link handlers
      linkHandlersRef.current.forEach((handler, link) => {
        link.removeEventListener("click", handler, true);
      });
      linkHandlersRef.current.clear();
    };
  }, [html]);

  return (
    <div
      ref={containerRef}
      className="prose max-w-none mb-4 text-gray-700 leading-relaxed description-container"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export default function OJTTaskPreview({ tasks, onClose, hideHeader = false }) {
  const [taskLanguages, setTaskLanguages] = useState({});

  useEffect(() => {
    if (tasks?.length) {
      const defaults = {};
      tasks.forEach(task => {
        defaults[task.id] = task.language || "en";
      });
      setTaskLanguages(defaults);
    }
  }, [tasks]);


  const getAvailableLanguagesForTask = (task) => {
    const languages = [task.language || "en"];
    if (task.translated && task.translated.length > 0) {
      task.translated.forEach(trans => {
        if (!languages.includes(trans.language)) {
          languages.push(trans.language);
        }
      });
    }
    return languages;
  };

  const getTaskInLanguage = (task, lang) => {
    if (lang === task.language) {
      return {
        id: task.id,
        title: task.title,
        description: task.description,
        language: task.language,
        media_url: task.media_url?.trim() !== '' ? task.media_url : null,
        media_type: task.media_type,
        reference_type: task.reference_type,
        reference_source: task.reference_source,
        external_reference_link: task.external_reference_link,
        link_url: task.link_url,
        media_source: task.media_source,
        tags: task.tags,
        freeTextadded: task.freeTextadded
      };
    }

    const translated = task.translated?.find(t => t.language === lang);
    if (translated) {
      const mediaUrl = translated.media_url?.trim() !== ''
        ? translated.media_url
        : (task.media_url?.trim() !== '' ? task.media_url : null);

      return {
        id: task.id,
        title: translated.title,
        description: translated.description,
        language: translated.language,
        media_url: mediaUrl,
        media_type: translated.media_type || task.media_type,
        reference_type: task.reference_type,
        reference_source: task.reference_source,
        external_reference_link: task.external_reference_link,
        link_url: task.link_url,
        media_source: task.media_source,
        tags: task.tags,
        freeTextadded: task.freeTextadded
      };
    }

    return {
      id: task.id,
      title: task.title,
      description: task.description,
      language: task.language,
      media_url: task.media_url?.trim() !== '' ? task.media_url : null,
      media_type: task.media_type,
      reference_type: task.reference_type,
      reference_source: task.reference_source,
      external_reference_link: task.external_reference_link,
      link_url: task.link_url,
      media_source: task.media_source,
      tags: task.tags,
      freeTextadded: task.freeTextadded
    };
  };

  const handleLanguageChange = (taskId, language) => {
    setTaskLanguages(prev => ({
      ...prev,
      [taskId]: language,
    }));
  };

  return (
    <div style={{ position: "relative", width: "100%" }}>
      <style>{`
        .description-container ul,
        .description-container ol {
          list-style-position: outside;
          margin-left: 1.5rem;
          margin-top: 0.5rem;
          margin-bottom: 0.5rem;
          padding-left: 1.5rem;
        }
        .description-container ul {
          list-style-type: disc;
        }
        .description-container ol {
          list-style-type: decimal;
        }
        .description-container li {
          margin-top: 0.25rem;
          margin-bottom: 0.25rem;
        }
      `}</style>
      {!hideHeader && (
        <div
          className="bg-white border-b border-gray-200"
          style={{
            position: "sticky",
            top: "-1.5rem",
            zIndex: 1000,
            padding: "1rem 1.5rem",
            margin: "-1.5rem -1.5rem 0",
          }}
        >
          <div className="relative">
            <button
              type="button"
              className="text-2xl text-gray-600 hover:text-gray-800 focus:outline-none cursor-pointer"
              style={{
                position: "absolute",
                zIndex: 1001,
                width: "40px",
                height: "40px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                right: "0.5rem",
                top: "0.5rem",
              }}
              onClick={onClose}
            >
              <i className="fas fa-times"></i>
            </button>

            <div className="pr-12">
              <h2 className="text-xl font-semibold" style={{ lineHeight: "1.5" }}>
                OJT Task Preview
              </h2>
              <p className="text-sm text-gray-600 mt-1" style={{ lineHeight: "1.5" }}>
                Each task displays in one language at a time. Main language is selected by default. Use the dropdown to switch languages.
              </p>
            </div>
          </div>
        </div>
      )}

      <div style={{ padding: "1rem 0" }}>
        <div className="space-y-8" style={{ paddingRight: "0.5rem" }}>
          {tasks.map((task, idx) => {
            const selectedLanguage = taskLanguages[task.id] || task.language || "en";
            const availableLanguages = getAvailableLanguagesForTask(task);
            const hasTranslations = availableLanguages.length > 1;

            const currentTask = getTaskInLanguage(task, selectedLanguage);
            const hasTranslation = selectedLanguage !== task.language &&
              task.translated?.find(t => t.language === selectedLanguage);
            const isFallback = selectedLanguage !== task.language && !hasTranslation;
            const isArabic = selectedLanguage?.toLowerCase().startsWith("ar");

            const hasReferenceInfo =
              currentTask.reference_type ||
              currentTask.reference_source ||
              currentTask.external_reference_link ||
              currentTask.link_url ||
              currentTask.media_source;

            return (
              <div
                key={`${task.id}-${selectedLanguage}`}
                dir={isArabic ? "rtl" : "ltr"}
                className={`mb-8 ${isArabic ? "text-right" : ""}`}
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-500">Task {idx + 1}</span>
                    {selectedLanguage !== task.language && hasTranslation && (
                      <span className="text-xs bg-green-100 text-green-800 px-2 py-1 rounded">
                        {selectedLanguage.toUpperCase()}
                      </span>
                    )}
                    {isFallback && (
                      <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                        {selectedLanguage.toUpperCase()}
                      </span>
                    )}
                  </div>

                  {hasTranslations && (
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-medium text-gray-600">
                        Language ({availableLanguages.length}):
                      </label>
                      <CustomSelectDropdown
                        value={selectedLanguage}
                        onChange={(e) => handleLanguageChange(task.id, e.target.value)}
                        options={availableLanguages.map(lang => ({
                          value: lang,
                          label: lang === task.language ? `${lang.toUpperCase()}` : lang.toUpperCase()
                        }))}
                        placeholder="Select Language"
                        className="min-w-[150px]"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-col lg:flex-row gap-6 h-full">
                  <div className="flex-1 bg-white rounded-lg shadow-lg p-8">
                    <div className="h-full flex flex-col justify-between">
                      <div>
                        <div className="mb-4 flex items-center gap-2 ">
                          <span className="bg-[#C0E0F6] text-[#3685C0] px-4 py-1 rounded-full text-sm font-medium">
                            {currentTask.custom_id || currentTask.id}
                          </span>
                          <span className="text-xl font-bold text-gray-800">{currentTask.title}</span>
                        </div>

                        <div className="mb-4">
                          language :
                          <span className="bg-[#00847E] text-white px-3 py-1 rounded-full text-xs font-medium uppercase ml-1">
                            {currentTask.language}
                          </span>
                        </div>

                        <DescriptionRenderer html={renderHtmlContent(`Description : ${currentTask.description || ""}`)} />

                        {hasReferenceInfo && (
                          <div className="mb-4 text-sm text-gray-600">
                            {currentTask.reference_type && (
                              <div className="mb-2">
                                <span className="font-medium">Reference Type:</span> {currentTask.reference_type}
                              </div>
                            )}
                            {currentTask.reference_source && (
                              <div className="mb-2">
                                <span className="font-medium">Reference Source:</span> {currentTask.reference_source}
                              </div>
                            )}
                            {currentTask.external_reference_link && (
                              <div className="mb-2">
                                <span className="font-medium">External Reference Link:</span>
                                <a
                                  href={currentTask.external_reference_link}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 underline break-all text-sm block mt-1"
                                >
                                  {currentTask.external_reference_link}
                                </a>
                              </div>
                            )}
                            {currentTask.link_url && (!currentTask.external_reference_link || currentTask.link_url !== currentTask.external_reference_link) && (
                              <div className="mb-2">
                                <span className="font-medium">Link URL:</span>
                                <a
                                  href={currentTask.link_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-blue-600 underline break-all text-sm block mt-1"
                                >
                                  {currentTask.link_url}
                                </a>
                              </div>
                            )}
                            {currentTask.media_source && (
                              <div>
                                <span className="font-medium">Media Source:</span> {currentTask.media_source}
                              </div>
                            )}
                          </div>
                        )}

                        {currentTask.tags && (
                          <div className="text-sm text-gray-600 mb-4">
                            <span className="font-medium">Tags:</span> {currentTask.tags}
                          </div>
                        )}

                        <div className="text-sm text-gray-600 mb-4">
                          <span className="font-medium">Free Text Box:</span>
                          <span
                            className={`ml-2 px-2 py-1 rounded-full text-xs font-medium ${
                              currentTask.freeTextadded === 1
                                ? "bg-green-100 text-green-800"
                                : "bg-gray-100 text-gray-600"
                            }`}
                          >
                            {currentTask.freeTextadded === 1 ? "Enabled" : "Disabled"}
                          </span>
                        </div>

                        {currentTask.freeTextadded === 1 && (
                          <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Your Response
                            </label>
                            <textarea
                              disabled
                              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
                              rows={4}
                              placeholder="Enter your response here..."
                              style={{ fontFamily: "inherit", fontSize: "14px", lineHeight: "1.5" }}
                            />
                            <div className="text-xs text-gray-500 mt-1">
                              Please provide your detailed response in the text area above.
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex-1 flex items-center justify-center">
                    {currentTask.media_url && currentTask.media_url.trim() !== "" ? (
                      <div className="w-80 h-64 flex items-center justify-center border-2 border-gray-300 rounded-lg shadow-lg bg-white p-4">
                        {currentTask.media_type === "image" ? (
                          <img
                            src={`${process.env.NEXT_PUBLIC_API_BASE_URL || "https://assessmentenginedev.mediantlabs.com"}/api/media/stream/${currentTask.media_url}`}
                            alt="Preview"
                            className="w-full h-full object-contain rounded-md"
                            onError={(e) => (e.target.style.display = "none")}
                          />
                        ) : currentTask.media_type === "video" || !currentTask.media_type ? (
                          <video
                            src={`${process.env.NEXT_PUBLIC_API_BASE_URL || "https://assessmentenginedev.mediantlabs.com"}/api/media/stream/${currentTask.media_url}`}
                            controls
                            preload="metadata"
                            className="w-full h-full object-contain rounded-md"
                            onError={(e) => (e.target.style.display = "none")}
                          >
                            Your browser does not support the video tag.
                          </video>
                        ) : null}
                      </div>
                    ) : (
                      ""
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
