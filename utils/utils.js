// Environment-aware media URL generator
export const getMediaUrl = (mediaPath) => {
  if (!mediaPath) return '';
  
  // Use the same API base URL as axios configuration
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "https://assessmentenginedev.mediantlabs.com";
  return `${apiBaseUrl}/api/media/stream/${mediaPath}`;
};
