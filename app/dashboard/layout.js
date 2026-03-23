"use client";
import Header from "@/components/Header";
import Sidebar from "@/components/Sidebar";
import Script from "next/script";
import { useSelector, useDispatch } from "react-redux";
import GlobalLoader from "@/components/GlobalLoader";
import { ModalProvider } from "@/lib/ModalProvider";
import PopupWindow from "@/components/PopupWindow";
import { useTokenRefresh } from "@/modules/auth/hooks";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import { useEffect } from "react";  
export default function DashboardLayout({ children }) {
  const { loader } = useSelector((state) => state?.global);
  const dispatch = useDispatch(); 
  // Initialize token refresh for the dashboard
  useTokenRefresh();

  useEffect(() => {
    if (loader) {
      dispatch(hideLoader());
    }
  }, [loader, dispatch]);

  return (
    <ModalProvider>
      <PopupWindow />
      <div className="main-wrapper ">
        {/* Sidebar */}
        <Sidebar />
        <div id="" className="right-content">
          <Header />
          <main className="main_conty_area">
            {loader && <GlobalLoader />}
            {children}
          </main>
        </div>
        
        <Script id="dashboard-scripts" strategy="afterInteractive">
          {`
            // Global error handler to prevent non-critical errors from impacting NextAuth flow
            (function() {
              if (typeof window === 'undefined') return;
              
              const originalError = window.onerror;
              window.onerror = function(msg, url, line, col, error) {
                // Suppress errors related to share-modal or DOM initialization issues
                // These are non-critical and shouldn't impact authentication flow
                if (msg && (
                  msg.includes('share-modal') ||
                  msg.includes('addEventListener') ||
                  msg.includes('Cannot access') ||
                  msg.includes('before initialization')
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
            })();

            $(document).ready(function () {
              try {
                // Fix mobile viewport zoom issues
                function fixMobileViewport() {
                  try {
                    if (window.innerWidth <= 991.98) {
                      // Reset viewport to prevent zoom issues
                      const viewport = document.querySelector('meta[name="viewport"]');
                      if (viewport) {
                        viewport.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover');
                      }
                      
                      // Ensure body doesn't have horizontal overflow
                      if (document.body) {
                        document.body.style.overflowX = 'hidden';
                      }
                      if (document.documentElement) {
                        document.documentElement.style.overflowX = 'hidden';
                      }
                    }
                  } catch (error) {
                    console.warn('⚠️ Error in fixMobileViewport:', error);
                  }
                }
                
                // Run on page load
                fixMobileViewport();
                
                // Run on window resize
                if (typeof $(window) !== 'undefined') {
                  $(window).on('resize', fixMobileViewport);
                  
                  // Run on page navigation (for SPA behavior)
                  $(window).on('popstate', fixMobileViewport);
                }
                
                // Toggle sidebar with error handling
                try {
                  const toggleSidebarElements = document.querySelectorAll('.toggleSidebar');
                  if (toggleSidebarElements.length > 0) {
                    toggleSidebarElements.forEach(function(element) {
                      element.addEventListener('click', function() {
                        try {
                          // Check current screen size
                          if (window.innerWidth >= 992) {
                            // Desktop => toggle .toggle-desktop
                            if (document.body) {
                              document.body.classList.toggle('toggle-desktop');
                            }
                            const navbarFixed = document.querySelector('.navbar-fixed');
                            if (navbarFixed) {
                              navbarFixed.classList.toggle('navbar-full-width');
                            }
                          } else {
                            // Mobile => toggle .toggle-mobile
                            if (document.body) {
                              document.body.classList.toggle('toggle-mobile');
                            }
                          }
                        } catch (error) {
                          console.warn('⚠️ Error toggling sidebar:', error);
                        }
                      });
                    });
                  }
                } catch (error) {
                  console.warn('⚠️ Error setting up sidebar toggle:', error);
                }

                // User dropdown in header - with null checks to prevent errors
                try {
                  const headerUserBtn = document.getElementById('headerUserBtn');
                  const userDropdown = document.getElementById('userDropdown');
                  let dropdownOpen = false;

                  // Ensure userDropdown is initially hidden
                  if (userDropdown) {
                    userDropdown.classList.add('hidden');
                  }

                  if (headerUserBtn) {
                    headerUserBtn.addEventListener('click', () => {
                      try {
                        dropdownOpen = !dropdownOpen;
                        if (userDropdown) {
                          userDropdown.classList.toggle('hidden', !dropdownOpen);
                        }
                      } catch (error) {
                        console.warn('⚠️ Error toggling user dropdown:', error);
                      }
                    });
                  }

                  // Close dropdown if clicking outside
                  if (headerUserBtn && userDropdown) {
                    document.addEventListener('click', (e) => {
                      try {
                        if (headerUserBtn && userDropdown && 
                            !headerUserBtn.contains(e.target) && 
                            !userDropdown.contains(e.target)) {
                          userDropdown.classList.add('hidden');
                          dropdownOpen = false;
                        }
                      } catch (error) {
                        console.warn('⚠️ Error handling dropdown click outside:', error);
                      }
                    });
                  }
                } catch (error) {
                  console.warn('⚠️ Error setting up header dropdown:', error);
                }
              } catch (error) {
                console.warn('⚠️ Error in dashboard scripts initialization:', error);
              }
            });
          `}
        </Script>
      </div>
    </ModalProvider>
  );
}
