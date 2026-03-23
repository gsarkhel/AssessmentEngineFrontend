"use client";

import { useAuth } from "@/modules/auth/hooks";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";

export default function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const [loginuser, setUser] = useState(null);
  const router = useRouter();
  const { isWorkday, userInfo } = useAuthMethod();
  
  useEffect(() => {
    setUser(user);
  }, [user]);

  // Check if user is super admin
  const isSuperAdmin = loginuser?.role === 'super_admin' || loginuser?.role === 'Super Admin';
  
  // For Workday users, show name; for NextAuth/admin users, show email or keep existing behavior
  const displayName = isWorkday 
    ? (loginuser?.firstname || userInfo?.name || "User")
    : (loginuser?.name || loginuser?.email || "User");
  return (
    <aside id="sidebar" className="sidebar h-screen overflow-y-auto">
      <div className="site_logo mb-3">
        <a href="#">
          <img src="/assets/img/logo.png" alt="" />
        </a>
      </div>
      <div
        onClick={() => {
          isSuperAdmin ? router.push("/dashboard/profile/" + loginuser?.id) : "";
        }}
        className={`mb-6 qb_left_user_main ${isSuperAdmin ? "cursor-pointer" : "cursor-default"}`}
      >
        <div className="flex align-center qb_left_user_block relative">
          <div className="user_left_panel">
            <img src={loginuser?.media_url ? loginuser.media_url : "/assets/img/user.jpg"} alt="User" />
          </div>
          <div className="qb_left_user">
            <p className="qb_left_user_sub_txt">Welcome</p>
            <p className="qb_left_user_txt">{displayName}</p>
          </div>
          {isSuperAdmin && <div className="qb_left_user_right_arr">
            <i className="fal fa-chevron-right"></i>
          </div>}
        </div>
      </div>
      <div className="side_panel_menu_block">
        <ul className="side_panel_menu">
         
          <li>
            <Link
              href="/dashboard/questions/list"
              className={`${pathname.includes("/questions") && (!pathname.includes("/questions/list/")|| pathname.includes("add") || pathname.includes("create-bank")) ? "current" : ""}`}
            >
              <span className="mr-2 side_panel_menu_icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="17.935"
                  height="20.14"
                  viewBox="0 0 17.935 20.14"
                >
                  <path
                    id="file-question-alt-svgrepo-com"
                    d="M13.14,12.07H8.1a1.007,1.007,0,0,0,0,2.014H13.14a1.007,1.007,0,0,0,0-2.014Zm1.007,8.056H6.091a1.007,1.007,0,0,1-1.007-1.007V5.021A1.007,1.007,0,0,1,6.091,4.014h5.035V7.035a3.021,3.021,0,0,0,3.021,3.021h3.021v1.007a1.007,1.007,0,0,0,2.014,0V9.049a.141.141,0,0,0,0-.06.866.866,0,0,0-.07-.272V8.626a1.078,1.078,0,0,0-.191-.282h0L12.878,2.3h0a1.007,1.007,0,0,0-.292-.191h-.081A.886.886,0,0,0,12.183,2H6.141A3.021,3.021,0,0,0,3.12,5.021v14.1A3.021,3.021,0,0,0,6.141,22.14H14.2a1.007,1.007,0,1,0,0-2.014ZM13.14,5.434l2.6,2.608H14.147A1.007,1.007,0,0,1,13.14,7.035Zm5.609,14.984A1.591,1.591,0,0,0,18.6,20.3a1.088,1.088,0,0,0-.363-.151,1.006,1.006,0,1,0,.735.6,1.2,1.2,0,0,0-.222-.332ZM13.14,16.1H8.1a1.007,1.007,0,1,0,0,2.014H13.14a1.007,1.007,0,0,0,0-2.014Zm4.894-3.021a3.021,3.021,0,0,0-2.618,1.51,1.01,1.01,0,1,0,1.752,1.007,1.007,1.007,0,1,1,.866,1.51,1.007,1.007,0,1,0,0,2.014,3.021,3.021,0,0,0,0-6.042ZM8.1,10.056H9.112a1.007,1.007,0,0,0,0-2.014H8.1a1.007,1.007,0,1,0,0,2.014Z"
                    transform="translate(-3.12 -2)"
                    fill="currentcolor"
                  />
                </svg>
              </span>
              <span>Question List</span>
            </Link>
          </li>
          <li>
            <Link
              href="/dashboard/question-bank/list"
              className={`${
                pathname.includes("/question-bank") ||
                (pathname.includes("/questions/list/") &&
                  !pathname.includes("add") &&
                  !pathname.includes("create-bank"))
                  ? "current"
                  : ""
              }`}
            >
              <span className="mr-2 side_panel_menu_icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="22.588"
                  height="16.205"
                  viewBox="0 0 22.588 16.205"
                >
                  <g
                    id="my-question-bank"
                    transform="translate(-203.481 -290.052)"
                  >
                    <path
                      id="Path_25"
                      data-name="Path 25"
                      d="M261.148,507.754l.6-.242-1.039-1.038-.33.813a12.486,12.486,0,0,0-4.434-1.439,7.8,7.8,0,0,0-1.338,1.853s6.658.749,9.386,6.129v-3.363a10.03,10.03,0,0,0-2.844-2.712Zm0,0"
                      transform="translate(-49.254 -207.9)"
                      fill="currentcolor"
                    ></path>
                    <path
                      id="Path_26"
                      data-name="Path 26"
                      d="M235.163,588.163s-4.472-5.779-9.541-4.672a7.5,7.5,0,0,0-.522,2.094s5.934-1.424,10.063,2.576Zm0,0"
                      transform="translate(-20.826 -282.567)"
                      fill="currentcolor"
                    ></path>
                    <path
                      id="Path_27"
                      data-name="Path 27"
                      d="M203.548,511.937a7.825,7.825,0,0,0,.044,2.254s5.593-3.049,10.844-.137c0,0-6.079-4.611-10.888-2.117Zm20.579-4.2a7.852,7.852,0,0,0-1.34-1.853,11.451,11.451,0,0,0-8.049,4.617v3.364c2.73-5.38,9.389-6.129,9.389-6.129Zm0,0"
                      transform="translate(0 -207.934)"
                      fill="currentcolor"
                    ></path>
                    <path
                      id="Path_28"
                      data-name="Path 28"
                      d="M524.081,588.216c4.13-4,10.064-2.576,10.064-2.576a7.466,7.466,0,0,0-.523-2.094c-5.067-1.108-9.541,4.672-9.541,4.672Zm0,0"
                      transform="translate(-308.87 -282.62)"
                      fill="currentcolor"
                    ></path>
                    <path
                      id="Path_29"
                      data-name="Path 29"
                      d="M444.782,304c-4.808-2.494-10.888,2.117-10.888,2.117,5.25-2.912,10.846.137,10.846.137A7.83,7.83,0,0,0,444.782,304Zm-6.993-9.953-1.989-1.988-4.408,4.407,1.989,1.988Zm1.518-1.528c.022-.02.044-.039.066-.062a1.405,1.405,0,0,0-1.968-2.007l0,0-1.276,1.278,1.989,1.987Zm-6.278,6.281-1.989-1.987-.469,1.421,1.039,1.038Zm0,0"
                      transform="translate(-218.781)"
                      fill="currentcolor"
                    ></path>
                  </g>
                </svg>
              </span>
              <span>Question Bank</span>
            </Link>
          </li>
          <li>
            <Link
              href="/dashboard/assessment/list"
              className={`${pathname.includes("/assessment") && !pathname.includes("/report") ? "current" : ""}`}
            >
              <span className="mr-2 side_panel_menu_icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20.296"
                  height="20.982"
                  viewBox="0 0 20.296 20.982"
                >
                  <path
                    id="assessment-report"
                    d="M75.463,72.982h3.324v8.551H75.463ZM81.156,69.8H84.48V81.532H81.156V69.8Zm5.984,1.819h3.324v9.914H87.141Zm5.3-4.438h3.324V81.537H92.436ZM94.1,60.555a1.489,1.489,0,0,0-1.489,1.489,1.405,1.405,0,0,0,.046.228l-2.974,2.881A1.449,1.449,0,0,0,88.9,64.9a1.475,1.475,0,0,0-1.3.807l-3.37-.664a1.456,1.456,0,0,0-2.838.151l-3.375,2.023a1.457,1.457,0,0,0-.884-.322,1.489,1.489,0,0,0,0,2.979,1.469,1.469,0,0,0,1.435-1.218l3.374-2.023a1.456,1.456,0,0,0,.884.322,1.479,1.479,0,0,0,1.027-.419l3.89.768a1.451,1.451,0,0,0,2.556-.727l3.364-3.132a1.452,1.452,0,0,0,.443.089,1.489,1.489,0,0,0,0-2.979Z"
                    transform="translate(-75.463 -60.555)"
                    fill="currentcolor"
                  ></path>
                </svg>
              </span>
              <span>Assessment</span>
            </Link>
          </li>
          <li>
            <Link
              href="/dashboard/OJTTask-List/list"
              className={`hover:underline ${
                pathname.includes("/OJT") && !pathname.includes("/report")  ? "current" : ""
              }`}
            >
              <span className="mr-2 side_panel_menu_icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20.426"
                  height="20.283"
                  viewBox="0 0 20.426 20.283"
                >
                  <path
                    id="training-1"
                    d="M65.381,83.531,64,83.821l-2.483,3.743.468.465.468.466,3.771-2.467.293-1.373,3.1-3.081-1.13-1.124-3.1,3.082ZM78.9,69.44a.337.337,0,0,1,.475,0,.329.329,0,0,1,0,.472l-5.44,5.4.849.843,5.439-5.4a.337.337,0,0,1,.476,0,.329.329,0,0,1,0,.472l-5.44,5.4.762.756c.013-.012.026-.019.039-.033l.576-.571h0L81.251,72.2a2.324,2.324,0,0,0,0-3.306,2.366,2.366,0,0,0-3.331,0l-4.583,4.549-.6.6c-.012.014-.02.028-.032.04l.761.757,5.443-5.4ZM71.07,73.819a4.785,4.785,0,0,0,.059-1.291,4.7,4.7,0,0,0-1.374-2.918,4.8,4.8,0,0,0-5.211-1.02l2.8,2.775a1.07,1.07,0,0,1,0,1.518l-1.167,1.158a1.082,1.082,0,0,1-1.524,0l-2.736-2.717a4.7,4.7,0,0,0,1.1,4.979,4.759,4.759,0,0,0,2.631,1.324,4.85,4.85,0,0,0,1.377.014c2.911,2.892,10.1,10.029,10.1,10.029a2.814,2.814,0,0,0,3.953,0,2.759,2.759,0,0,0,0-3.923l-10-9.93Zm9.141,13a1.465,1.465,0,0,1-2.061,0,1.441,1.441,0,0,1,0-2.043,1.466,1.466,0,0,1,2.058,0A1.435,1.435,0,0,1,80.21,86.816Z"
                    transform="translate(-61.515 -68.212)"
                    fill="currentcolor"
                  ></path>
                </svg>
              </span>
              <span>OJT</span>
            </Link>
            {/* <div className=" bg-white p-4"> */}
            {/* Main OJT menu */}
            {/* <div className="flex items-center gap-2 p-3 ">
                <span className="side_panel_menu_icon">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20.426" height="20.283" viewBox="0 0 20.426 20.283">
                    <path
                      id="training-1"
                      d="M65.381,83.531,64,83.821l-2.483,3.743.468.465.468.466,3.771-2.467.293-1.373,3.1-3.081-1.13-1.124-3.1,3.082ZM78.9,69.44a.337.337,0,0,1,.475,0,.329.329,0,0,1,0,.472l-5.44,5.4.849.843,5.439-5.4a.337.337,0,0,1,.476,0,.329.329,0,0,1,0,.472l-5.44,5.4.762.756c.013-.012.026-.019.039-.033l.576-.571h0L81.251,72.2a2.324,2.324,0,0,0,0-3.306,2.366,2.366,0,0,0-3.331,0l-4.583,4.549-.6.6c-.012.014-.02.028-.032.04l.761.757,5.443-5.4ZM71.07,73.819a4.785,4.785,0,0,0,.059-1.291,4.7,4.7,0,0,0-1.374-2.918,4.8,4.8,0,0,0-5.211-1.02l2.8,2.775a1.07,1.07,0,0,1,0,1.518l-1.167,1.158a1.082,1.082,0,0,1-1.524,0l-2.736-2.717a4.7,4.7,0,0,0,1.1,4.979,4.759,4.759,0,0,0,2.631,1.324,4.85,4.85,0,0,0,1.377.014c2.911,2.892,10.1,10.029,10.1,10.029a2.814,2.814,0,0,0,3.953,0,2.759,2.759,0,0,0,0-3.923l-10-9.93Zm9.141,13a1.465,1.465,0,0,1-2.061,0,1.441,1.441,0,0,1,0-2.043,1.466,1.466,0,0,1,2.058,0A1.435,1.435,0,0,1,80.21,86.816Z"
                      transform="translate(-61.515 -68.212)"
                      fill="currentcolor"
                    ></path>
                  </svg>
                </span>
                <span className="font-medium">OJT</span>
                <i className="fas fa-angle-right ml-auto"></i>
              </div> */}

            {/* Submenu - always open */}
            {/* <ul className=" text-sm text-blue-600">
                <li>
                  <Link href="/dashboard/OJTTask/list" className={`hover:underline ${pathname.includes("/OJTTask/") ? "current" : ""}`}>
                    • OJT Tasks
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard/OJTTask-List/list" className={`hover:underline ${pathname.includes("/OJTTask-List") ? "current" : ""}`}>
                    • OJT Task Lists
                  </Link>
                </li>
              </ul> */}
            {/* </div> */}
          </li>
          <li>
            {/* {isSuperAdmin ? ( */}
              <Link
                href="/dashboard/reports"
                className={`${pathname.includes("/reports")  ? "current" : ""}`}
              >
                <span className="mr-2 side_panel_menu_icon">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20.296"
                    height="20.982"
                    viewBox="0 0 20.296 20.982"
                  >
                    <path
                      id="assessment-report"
                      d="M75.463,72.982h3.324v8.551H75.463ZM81.156,69.8H84.48V81.532H81.156V69.8Zm5.984,1.819h3.324v9.914H87.141Zm5.3-4.438h3.324V81.537H92.436ZM94.1,60.555a1.489,1.489,0,0,0-1.489,1.489,1.405,1.405,0,0,0,.046.228l-2.974,2.881A1.449,1.449,0,0,0,88.9,64.9a1.475,1.475,0,0,0-1.3.807l-3.37-.664a1.456,1.456,0,0,0-2.838.151l-3.375,2.023a1.457,1.457,0,0,0-.884-.322,1.489,1.489,0,0,0,0,2.979,1.469,1.469,0,0,0,1.435-1.218l3.374-2.023a1.456,1.456,0,0,0,.884.322,1.479,1.479,0,0,0,1.027-.419l3.89.768a1.451,1.451,0,0,0,2.556-.727l3.364-3.132a1.452,1.452,0,0,0,.443.089,1.489,1.489,0,0,0,0-2.979Z"
                      transform="translate(-75.463 -60.555)"
                      fill="currentcolor"
                    ></path>
                  </svg>
                </span>
                <span>Reports</span>
              </Link>
            {/* ) : (
              <div className="opacity-50 cursor-not-allowed text-gray-400" title="Access restricted to Super Admin users" style={{padding: "10px 30px", alignItems: "center"}}>
                <span className="mr-2 side_panel_menu_icon">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20.296"
                    height="20.982"
                    viewBox="0 0 20.296 20.982"
                  >
                    <path
                      id="assessment-report"
                      d="M75.463,72.982h3.324v8.551H75.463ZM81.156,69.8H84.48V81.532H81.156V69.8Zm5.984,1.819h3.324v9.914H87.141Zm5.3-4.438h3.324V81.537H92.436ZM94.1,60.555a1.489,1.489,0,0,0-1.489,1.489,1.405,1.405,0,0,0,.046.228l-2.974,2.881A1.449,1.449,0,0,0,88.9,64.9a1.475,1.475,0,0,0-1.3.807l-3.37-.664a1.456,1.456,0,0,0-2.838.151l-3.375,2.023a1.457,1.457,0,0,0-.884-.322,1.489,1.489,0,0,0,0,2.979,1.469,1.469,0,0,0,1.435-1.218l3.374-2.023a1.456,1.456,0,0,0,.884.322,1.479,1.479,0,0,0,1.027-.419l3.89.768a1.451,1.451,0,0,0,2.556-.727l3.364-3.132a1.452,1.452,0,0,0,.443.089,1.489,1.489,0,0,0,0-2.979Z"
                      transform="translate(-75.463 -60.555)"
                      fill="currentcolor"
                    ></path>
                  </svg>
                </span>
                <span>Reports</span>
              </div>
            )} */}
          </li>
          <li>
            {isSuperAdmin ? (
              <a
                href="/dashboard/user-management"
                className={`${
                  pathname.includes("/user-management") ? "current" : ""
                }`}
              >
                <span className="mr-2 side_panel_menu_icon">
                  <svg
                    id="Group_3"
                    data-name="Group 3"
                    xmlns="http://www.w3.org/2000/svg"
                    width="20.456"
                    height="17.247"
                    viewBox="0 0 20.456 17.247"
                  >
                    <g
                      id="Group_2"
                      data-name="Group 2"
                      transform="translate(0 0)"
                    >
                      <path
                        id="Path_10"
                        data-name="Path 10"
                        d="M11,13.021c-.228-.01-.457-.021-.7-.021a13.371,13.371,0,0,0-6.864,1.89A3.035,3.035,0,0,0,2,17.517v1.713a1.041,1.041,0,0,0,1.038,1.038h8.577a7.231,7.231,0,0,1-1.308-4.154A7.344,7.344,0,0,1,11,13.021Z"
                        transform="translate(-2 -4.05)"
                        fill="currentcolor"
                      ></path>
                      <circle
                        id="Ellipse_1"
                        data-name="Ellipse 1"
                        cx="4.095"
                        cy="4.095"
                        r="4.095"
                        transform="translate(4.293)"
                        fill="currentcolor"
                      ></circle>
                      <path
                        id="Path_11"
                        data-name="Path 11"
                        d="M21.074,16.192a4.5,4.5,0,0,0-.062-.654l.872-.758a.522.522,0,0,0,.1-.654l-.613-1.059a.507.507,0,0,0-.613-.228l-1.1.374a3.787,3.787,0,0,0-1.122-.654l-.228-1.132a.522.522,0,0,0-.509-.415H16.577a.522.522,0,0,0-.509.415l-.228,1.132a3.787,3.787,0,0,0-1.122.654l-1.1-.374a.515.515,0,0,0-.613.228l-.613,1.059a.522.522,0,0,0,.1.654l.872.758a4.5,4.5,0,0,0-.062.654,4.5,4.5,0,0,0,.062.654L12.5,17.6a.522.522,0,0,0-.1.654l.613,1.059a.507.507,0,0,0,.613.228l1.1-.374a3.787,3.787,0,0,0,1.122.654l.228,1.132a.522.522,0,0,0,.509.415H17.8a.522.522,0,0,0,.509-.415l.228-1.132a3.787,3.787,0,0,0,1.122-.654l1.1.374a.515.515,0,0,0,.613-.228l.613-1.059a.522.522,0,0,0-.1-.654l-.872-.758A4.5,4.5,0,0,0,21.074,16.192ZM17.18,18.269a2.077,2.077,0,1,1,2.077-2.077A2.083,2.083,0,0,1,17.18,18.269Z"
                        transform="translate(-1.603 -4.127)"
                        fill="currentcolor"
                      ></path>
                    </g>
                  </svg>
                </span>
                <span>User Management</span>
              </a>
            ) : (
              <div className="opacity-50 cursor-not-allowed text-gray-400" title="Access restricted to Super Admin users" style={{padding: "10px 30px", alignItems: "center"}}>
                <span className="mr-2 side_panel_menu_icon">
                  <svg
                    id="Group_3"
                    data-name="Group 3"
                    xmlns="http://www.w3.org/2000/svg"
                    width="20.456"
                    height="17.247"
                    viewBox="0 0 20.456 17.247"
                  >
                    <g
                      id="Group_2"
                      data-name="Group 2"
                      transform="translate(0 0)"
                    >
                      <path
                        id="Path_10"
                        data-name="Path 10"
                        d="M11,13.021c-.228-.01-.457-.021-.7-.021a13.371,13.371,0,0,0-6.864,1.89A3.035,3.035,0,0,0,2,17.517v1.713a1.041,1.041,0,0,0,1.038,1.038h8.577a7.231,7.231,0,0,1-1.308-4.154A7.344,7.344,0,0,1,11,13.021Z"
                        transform="translate(-2 -4.05)"
                        fill="currentcolor"
                      ></path>
                      <circle
                        id="Ellipse_1"
                        data-name="Ellipse 1"
                        cx="4.095"
                        cy="4.095"
                        r="4.095"
                        transform="translate(4.293)"
                        fill="currentcolor"
                      ></circle>
                      <path
                        id="Path_11"
                        data-name="Path 11"
                        d="M21.074,16.192a4.5,4.5,0,0,0-.062-.654l.872-.758a.522.522,0,0,0,.1-.654l-.613-1.059a.507.507,0,0,0-.613-.228l-1.1.374a3.787,3.787,0,0,0-1.122-.654l-.228-1.132a.522.522,0,0,0-.509-.415H16.577a.522.522,0,0,0-.509.415l-.228,1.132a3.787,3.787,0,0,0-1.122.654l-1.1-.374a.515.515,0,0,0-.613.228l-.613,1.059a.522.522,0,0,0,.1.654l.872.758a4.5,4.5,0,0,0-.062.654,4.5,4.5,0,0,0,.062.654L12.5,17.6a.522.522,0,0,0-.1.654l.613,1.059a.507.507,0,0,0,.613.228l1.1-.374a3.787,3.787,0,0,0,1.122.654l.228,1.132a.522.522,0,0,0,.509.415H17.8a.522.522,0,0,0,.509-.415l.228-1.132a3.787,3.787,0,0,0,1.122-.654l1.1.374a.515.515,0,0,0,.613-.228l.613-1.059a.522.522,0,0,0-.1-.654l-.872-.758A4.5,4.5,0,0,0,21.074,16.192ZM17.18,18.269a2.077,2.077,0,1,1,2.077-2.077A2.083,2.083,0,0,1,17.18,18.269Z"
                        transform="translate(-1.603 -4.127)"
                        fill="currentcolor"
                      ></path>
                    </g>
                  </svg>
                </span>
                <span>User Management</span>
              </div>
            )}
          </li>
        </ul>
      </div>
    </aside>
  );
}
