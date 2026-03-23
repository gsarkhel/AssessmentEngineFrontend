"use client";
import { signOut, useSession } from "next-auth/react";
import React, { useEffect, useState, useRef } from "react";
import SearchBar from "./SearchBar";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { getLanguages } from "@/modules/global/api";
import { handleLogout } from "@/app/utils/authUtils";
import { useAuth } from "@/modules/auth/hooks";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { getApiSession } from "@/app/utils/sessionHelper";

export default function Header() {
  const router = useRouter();
  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const globalState = useSelector((state) => state.global);
  console.log("setBackNavigation", globalState);
  const { isBackEnable, label, navigationPath } = globalState.backnavigation;
  const { data: session, status } = useSession();
  const { user } = useAuth();
  const { isWorkday, isNextAuth, userInfo } = useAuthMethod();
  const languagesLoaded = useRef(false);
  
  // For Workday users, show name; for NextAuth/admin users, show email
  const displayName = isWorkday 
    ? (user?.name || userInfo?.name || session?.user?.name || "User")
    : (session?.user?.email || user?.email || "User");
  
  useEffect(() => {
    // Load languages for both NextAuth and Workday authentication
    // Use getApiSession to get the correct session object for API calls
    const apiSession = getApiSession({ isNextAuth, isWorkday, session, userInfo });
    
    // For Workday: Languages API doesn't need session parameter - Axios interceptor handles token
    // For NextAuth: Still check for valid session
    // The key is to ensure we don't block on apiSession.accessToken for Workday users
    // since the Axios interceptor will fetch the SSO token from the Workday session
    const hasValidSession = isWorkday 
      ? userInfo // For Workday, just check if userInfo exists (authentication completed)
      : (apiSession && (apiSession?.accessToken || apiSession?.workdayAccessToken)); // For NextAuth, check accessToken
    
    if (hasValidSession && !languagesLoaded.current) {
      // Small delay to ensure session is stable (especially for Workday after SSO login)
      const delay = isWorkday ? 500 : 100; // Longer delay for Workday to ensure SSO token is available
      const timer = setTimeout(() => {
        // For Workday, pass empty object since we don't rely on session.accessToken anymore
        // The Axios interceptor will automatically fetch the SSO token from the Workday session
        getLanguages(isWorkday ? {} : apiSession);
        languagesLoaded.current = true;
      }, delay);
      
      return () => clearTimeout(timer);
    }
  }, [session, isWorkday, isNextAuth, userInfo]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target) &&
        event.target.id !== "headerUserBtn"
      ) {
        setDropdownOpen(false);
      }
    }
    if (typeof document !== 'undefined') {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, []);

  // Handle logout for both authentication methods
  const handleLogoutClick = async (e) => {
    e.preventDefault();
    setDropdownOpen(false);
    
    await handleLogout({
      redirect: true,
      redirectUrl: "/login",
      router: router
    });
  };

  return (
    <header className="navbar-fixed ">
      <div className="navbar_inner">
        <div className="toggle_nav_ar">
          <button id="sidebar-toggle" className="toggleSidebar">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7" />
            </svg>
          </button>
          {isBackEnable && (
            <button
              className="flex items-center ml-5"
              onClick={() => {
                // Check if we're in assessment edit mode with no banks (prevent navigation)
                // This is a workaround - the actual validation should be in the assessment page
                if (navigationPath && navigationPath.trim() !== "") {
                  router.push(navigationPath);
                } else if (navigationPath === null) {
                  // Navigation is blocked - do nothing
                  return;
                } else {
                  router.back();
                }
              }}
            >
              <i className="far fa-chevron-left"></i>
              <h1 className="top_bar_heading ml-4 cursor-pointer boldfont"> {label}</h1>
            </button>
          )}
          {!isBackEnable && label && <h1 className="top_bar_heading ml-4 bold">{label}</h1>}
        </div>
        <div className="flex items-center space-x-4 ml-auto">
          <div className="relative hidden sm:block">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3">
              {" "}
              {/* <svg
                className="h-5 w-5 text-gray-400"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clipRule="evenodd"
                />
              </svg>{" "} */}
            </span>
            {/* <input className="" type="text" placeholder="Search" /> */}
            {/* <SearchBar
              addClss="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="Search"
              onChangeValue={(value) => {
                console.log("value ", value);
              }}
            ></SearchBar> */}
          </div>
          {/* <button className="text-gray-500 hover:text-gray-700 relative p-1 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500" aria-label="View notifications">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341A6.002 6.002 0 006 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <span className="absolute top-0 right-0 block h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" aria-hidden="true"></span>
          </button> */}
          <div className="flex items-center space-x-2">
            <div className="relative">
              <div className="flex items-center space-x-2">
                <div className="text-right hidden sm:block">
                  <div className="text-sm font-medium text-gray-700">
                    {displayName}
                  </div>
                  <div className="text-xs text-gray-500">
                    {user?.email || session?.user?.email || ""}
                  </div>
                </div>
                <img
                  src={user?.media_url ? user.media_url : "/assets/img/user.jpg"}
                  alt="User"
                  id="headerUserBtn"
                  className="w-8 h-8 rounded-full cursor-pointer"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                />
              </div>

              {isDropdownOpen && (
                <div
                  ref={dropdownRef}
                  id="userDropdown"
                  className="absolute right-0 mt-2 bg-white border border-gray-200 rounded shadow-md z-50 min-w-[12rem] max-w-[20rem]"
                >
                  <div className="px-4 py-2 border-b border-gray-100" 
                  
                  >

                    <div className="text-sm font-medium text-gray-700" >
                      {displayName}
                    </div>
                    <div className="text-xs text-gray-500 break-words break-all whitespace-normal">
                      {user?.email || session?.user?.email || ""}
                    </div>
                  </div>
                  {/* <a href="#" className="block px-4 py-2 text-gray-700 hover:bg-gray-50">
                    Help
                  </a> */}
                  <a
                    onClick={handleLogoutClick}
                    className="block px-4 py-2 text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    Logout
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
