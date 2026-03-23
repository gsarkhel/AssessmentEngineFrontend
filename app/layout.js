import { Geist, Geist_Mono } from "next/font/google";
import "@/styles/globals.css";
import "@/styles/css/style.css";
import "@/styles/css/font-awesome-all.css";
import Script from "next/script";
import ClientProviders from "@/lib/ClientProviders";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "Assessment Engine",
  description: "",
  viewport: "width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ClientProviders>
          {children}
        </ClientProviders>
        <script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
        <Script id="global-error-handler" strategy="afterInteractive">
          {`
            // Global error handler to prevent non-critical errors from impacting NextAuth flow
            (function() {
              if (typeof window === 'undefined') return;
              
              // Handle ChunkLoadError - reload page when chunk fails to load
              window.addEventListener('error', function(event) {
                if (event.message && (
                  event.message.includes('ChunkLoadError') ||
                  event.message.includes('Loading chunk') ||
                  event.message.includes('Failed to fetch dynamically imported module')
                )) {
                  console.warn('⚠️ ChunkLoadError detected, attempting to reload page...');
                  // Only reload if it's a chunk loading error
                  if (event.filename && event.filename.includes('_next/static/chunks')) {
                    // Wait a bit before reloading to avoid infinite loops
                    setTimeout(() => {
                      window.location.reload();
                    }, 1000);
                    event.preventDefault();
                    return true;
                  }
                }
                return false;
              }, true);

              // Handle uncaught errors
              const originalError = window.onerror;
              window.onerror = function(msg, url, line, col, error) {
                // Handle ChunkLoadError
                if (msg && typeof msg === 'string' && (
                  msg.includes('ChunkLoadError') ||
                  msg.includes('Loading chunk') ||
                  msg.includes('Failed to fetch dynamically imported module')
                )) {
                  console.warn('⚠️ ChunkLoadError detected, reloading page...');
                  setTimeout(() => {
                    window.location.reload();
                  }, 1000);
                  return true; // Suppress error
                }
                
                // Suppress errors related to share-modal, DOM initialization, or variable access issues
                // These are non-critical and shouldn't impact authentication flow
                if (msg && (
                  typeof msg === 'string' && (
                    msg.includes('share-modal') ||
                    msg.includes('addEventListener') ||
                    msg.includes('Cannot access') ||
                    msg.includes('before initialization') ||
                    msg.includes('Cannot read properties of null')
                  )
                )) {
                  console.warn('⚠️ Non-critical error suppressed (does not impact authentication):', msg);
                  return true; // Suppress error
                }
                // Let other errors through
                if (originalError) {
                  return originalError.apply(this, arguments);
                }
                return false;
              };

              // Handle unhandled promise rejections
              window.addEventListener('unhandledrejection', function(event) {
                const reason = event.reason;
                const reasonString = reason?.toString() || '';
                const message = reason?.message || '';
                
                // Handle ChunkLoadError in promise rejections
                if (reasonString.includes('ChunkLoadError') || 
                    message.includes('ChunkLoadError') ||
                    reasonString.includes('Loading chunk') ||
                    message.includes('Loading chunk') ||
                    reasonString.includes('Failed to fetch dynamically imported module') ||
                    message.includes('Failed to fetch dynamically imported module')) {
                  console.warn('⚠️ ChunkLoadError in promise rejection, reloading page...');
                  setTimeout(() => {
                    window.location.reload();
                  }, 1000);
                  event.preventDefault();
                  return;
                }
                
                // Suppress non-critical promise rejections
                if (reasonString.includes('share-modal') || 
                    message.includes('share-modal') ||
                    reasonString.includes('addEventListener') ||
                    message.includes('addEventListener') ||
                    reasonString.includes('Cannot access') ||
                    message.includes('Cannot access')) {
                  console.warn('⚠️ Non-critical promise rejection suppressed (does not impact authentication):', reason);
                  event.preventDefault(); // Suppress error
                }
              });
            })();
          `}
        </Script>
        {/* <Script src="assets/js/custom.js" strategy="lazyOnload" /> */}
      </body>
    </html>
  );
}
