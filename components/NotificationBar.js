"use client";

// Add rate limiting error handling
export const showRateLimitError = (message = "Too many requests. Please wait a moment and try again.") => {
  // You can implement this to show a user-friendly rate limit message
  console.warn("Rate limit error:", message);
  // You could dispatch to a global state or show a toast notification
};

export default function NotificationBar({ text, onclicked, bgColor="green" }) {
  console.log(text)

  return (
    <div className={"h-7 py-5 my-5 flex items-center justify-between bg-"+bgColor+"-100 border border-green-300 text-"+bgColor+"-800 text-sm px-4 py-3 rounded shadow-sm w-full "}>
      <div className="flex items-center space-x-2">
        <svg
          className={"w-5 h-5 text-"+bgColor+"-600"}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11H9v4h2V7zm0 6H9v2h2v-2z"
            clipRule="evenodd"
          />
        </svg>
        <span>{text}</span>
      </div>
      <button
        className={"text-"+bgColor+ "-700 hover:text-"+bgColor+"-900 text-xl font-bold cursor-pointer"}
        onClick={() => onclicked()}
        aria-label="Close notification"
      >
        ✕
      </button>
    </div>
  );
}
