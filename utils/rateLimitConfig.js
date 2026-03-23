// Rate limiting configuration
export const RATE_LIMIT_CONFIG = {
  // Client-side rate limiting
  CLIENT: {
    MAX_REQUESTS_PER_MINUTE: 30,
    RESET_INTERVAL: 60000, // 1 minute
    RETRY_DELAYS: [2000, 4000, 8000, 16000], // Exponential backoff delays
    MAX_RETRIES: 3,
  },
  
  // API endpoint specific limits
  ENDPOINTS: {
    // Sensitive endpoints with stricter limits
    AUTH: {
      login: { maxRequests: 5, windowMs: 60000 },
      refresh: { maxRequests: 10, windowMs: 60000 },
    },
    // Regular endpoints
    DEFAULT: {
      maxRequests: 30,
      windowMs: 60000,
    },
  },
  
  // Error messages
  MESSAGES: {
    RATE_LIMIT_EXCEEDED: "Too many requests. Please wait a moment and try again.",
    RETRY_AFTER: "Please wait before making more requests.",
    TOO_MANY_ATTEMPTS: "Too many attempts. Please try again later.",
  },
  
  // Monitoring
  MONITORING: {
    ENABLED: true,
    LOG_LEVEL: 'warn', // 'info', 'warn', 'error'
    //alert_THRESHOLD: 20, // //alert when more than 20 requests per minute
  },
};

// Helper function to get endpoint-specific limits
export const getEndpointLimit = (endpoint) => {
  if (endpoint.includes('/login') || endpoint.includes('/refresh')) {
    return RATE_LIMIT_CONFIG.ENDPOINTS.AUTH.login;
  }
  return RATE_LIMIT_CONFIG.ENDPOINTS.DEFAULT;
};

// Helper function to check if rate limit is exceeded
export const isRateLimitExceeded = (requestCount, maxRequests) => {
  return requestCount >= maxRequests;
};

// Helper function to calculate retry delay
export const getRetryDelay = (attempt, delays = RATE_LIMIT_CONFIG.CLIENT.RETRY_DELAYS) => {
  const delay = delays[Math.min(attempt, delays.length - 1)];
  return delay || delays[delays.length - 1];
};
