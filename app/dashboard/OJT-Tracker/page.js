"use client";
import { React, useEffect, useState } from "react";
import Button from "@/components/Button";
import { useRouter } from "next/navigation";
import QDetailsCard from "../components/QDetailsCard";
import NotificationBar from "@/components/NotificationBar";
import { useModal } from "@/lib/ModalProvider";
import TableWithFilters from "../components/TableWithFilters";
import { useDispatch, useSelector } from "react-redux";

import { getAllOJTTasksApi } from "@/modules/OJTTask/api";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { hideLoader, setBackNavigation, showLoader } from "@/store/slices/global";
import QListView from "../components/QListView";
import ToggleButton from "@/components/ToggleButton";

const OJTdata = [
  {
    id: "OJT 1",
    title: "Lorem ipsum dolor sit amet",
    learnerName: "learner 1",
    instructorName: "admin 1",
    language: "EN,ES,FR,HI",
    status: "complete",
  },
  {
    id: "OJT 2",
    title: "Lorem ipsum dolor sit amet",
    learnerName: "learner 1",
    instructorName: "admin 1",
    language: "EN,ES,FR,HI",
    status: "In progress",
  },
  {
    id: "OJT 3",
    title: "Lorem ipsum dolor sit amet",
    learnerName: "learner 1",
    instructorName: "admin 1",
    language: "EN,ES,FR,HI",
    status: "complete",
  },
  {
    id: "OJT 4",
    title: "Lorem ipsum dolor sit amet",
    learnerName: "learner 1",
    instructorName: "admin 1",
    language: "EN,ES,FR,HI",
    status: "complete",
  },
  {
    id: "OJT 5",
    title: "Lorem ipsum dolor sit amet",
    learnerName: "learner 1",
    instructorName: "admin 1",
    language: "EN,ES,FR,HI",
    status: "complete",
  },
];

export default function page() {
  const { data: session, status } = useSession();
  
  // Use unified authentication method to support both NextAuth and Workday SSO
  const {
    authMethod,
    isAuthenticated,
    isLoading: authLoading,
    error: authError,
    userInfo,
    isNextAuth,
    isWorkday
  } = useAuthMethod();
  
  // Get the appropriate session object for API calls
  const getApiSession = () => {
    if (isNextAuth && session) {
      // Use NextAuth session
      return session;
    } else if (isWorkday && userInfo) {
      // Use Workday SSO session (which now contains SSO token)
      return userInfo;
    }
    return null;
  };
  const { openModal, closeModal } = useModal();

  const subHeaderdata = ["Created By", "language", "Tags"];
  const [selectedTasks, setSelectedTasks] = useState([]);
  const [Tasks, setTasks] = useState([]);
  const [listView, setListView] = useState(true);
  const [notificationShow, setNotificationShow] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [selectedOrder, setSelectedOrder] = useState("");
  const [order_by, setOrder_by] = useState("");

  const [searchString, setSearchString] = useState("");
  const router = useRouter();
  const { language } = useSelector((state) => state?.global);
  const dispatch = useDispatch();

  const SortData = [
    {
      name: "Most Recent to Oldest",
      code: "created_at",
    },
    {
      name: "Alphabetically A-Z",
      code: "asc",
    },
    {
      name: "Alphabetically Z-A",
      code: "desc",
    },
  ];

  useEffect(() => {
    dispatch(setBackNavigation({ label: "OJT Task Lists" }));

    const apiSession = getApiSession();
    if (apiSession) {
      getOJTTasksData();
    } else {
      setTasks(OJTdata); //for offline dummy data
    }

    return () => {
      dispatch(setBackNavigation({ label: "" }));
    };
  }, [isAuthenticated, userInfo, selectedLanguage, searchString, selectedOrder, order_by]);
  // get All Tasks data from server
  const getOJTTasksData = async () => {
    dispatch(showLoader());
    const apiSession = getApiSession();
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      dispatch(hideLoader());
      return;
    }
    const res = await getAllOJTTasksApi(apiSession, {
      lang: selectedLanguage,
      search: searchString,
      order_direction: selectedOrder,
      order_by: order_by,
    });
    console.log("api call ", res.data);
    setTasks(res.data);
    dispatch(hideLoader());
  };
  const deleteSelectedTasks = async () => {
    console.log(selectedTasks);

    const remaining = [];
    const slugArr = [];
    for (const q of Tasks) {
      if (selectedTasks.includes(q.id)) {
        slugArr.push(q.slug);
      } else {
        remaining.push(q); // not selected, keep it
      }
      if (slugArr.length > 0) {
        // try {
        //   const apiSession = getApiSession();
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }
    await deleteQuestionApi(apiSession, q.slug);
        // } catch (err) {
        //   console.error("Failed to delete:", slugArr, err);
        //   remaining.push(q); // if failed, keep it
        // }
      }
      closeModal();
    }

    setTasks(remaining);
  };
  const handleSelectAll = (e) => {
    const { checked } = e.target;
    if (checked) {
      const allids = Tasks?.map((question) => question.id);
      setSelectedTasks([...allids]);
    } else {
      setSelectedTasks([]);
    }
  };

  const handleTaskselector = (id) => {
    if (selectedTasks?.includes(id)) {
      const tempList = [...selectedTasks];
      const index = tempList?.indexOf(id);
      tempList.splice(index, 1);
      console.log("index", index);
      setSelectedTasks([...tempList]);
    } else {
      const tempList = [...selectedTasks];
      tempList.push(id);
      setSelectedTasks([...tempList]);
    }
  };

  
  // Show loading while checking authentication
  if (authLoading || status === "loading") {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated || (!session && !userInfo)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Authentication Required</h1>
          <p className="text-gray-600 mb-4">Please log in to access this page.</p>
          <button 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.location.href = '/login';
              }
            }}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            title="Navigate to login page"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-end space-x-2 mb-4">
        <Button
          onClicked={() => {
            router.push("/dashboard/OJTTask-List/list");
          }}
          classList="button_gen_dark"
          id="cancelBtn"
          text={"Cancel"}
          tooltip="Go back to OJT task list"
        ></Button>

        {/* <Button
          onClicked={() => {
            router.push(`/dashboard/OJTTask-List/list/addtobank`);
          }}
          classList="button_gen"
          id="addToTaskListBtn"
          icon={<i className="far fa-plus"></i>}
          text={"Add to Task List"}
        ></Button>
        <Button
          onClicked={() => {
            console.log("/dashboard/profile");
          }}
          classList="button_gen"
          id="OJTTrackerBtn"
          text={"OJT Tracker"}
        ></Button>
        <Button
          onClicked={() => {
            openModal(
              <div className="">
                <div className="flex justify-center items-center p-4">
                  <i className="far fa-times-circle text-red-500 text-5xl"></i>
                </div>
                <div className="text-center p-4">
                  <h2 className="text-2xl font-semibold mb-2">
                    Are you Sure?
                  </h2>
                  <p className="text-gray-500 text-sm">
                    Do you really want to delete these Tasks?
                    <br />
                    This process cannot be undone.
                  </p>
                </div>
                <div className="flex justify-center space-x-4">
                  <Button
                    onClicked={closeModal}
                    classList="button_gen_dark"
                    id="cancelBtn"
                    text={"Cancel"}
                  ></Button>
                  <Button
                    onClicked={deleteSelectedTasks}
                    classList="flex bg-red-500 gap-x-4"
                    id="createBtn"
                    icon={<i className="fas fa-trash"></i>}
                    text={"Delete"}
                  ></Button>
                </div>
              </div>
            );
          }}
          classList="button_gen"
          id="openModalBtn"
          icon={<i className="fas fa-trash"></i>}
          text={"Delete"}
        ></Button> */}
      </div>

      <div className="question_dashboard" style={{ overflowY: "auto" , height: "calc(100vh - 100px)", paddingRight: "10px"}}>
        <div className="flex justify-between items-center mb-4">
          <div className="conty_header_ar items-center justify-center mr-5">
            <div className="conty_header_search_ar">
              <span className="ch_search_icon">
                <i className="far fa-search"></i>
              </span>
              <input
                onChange={(e) => {
                  const searchvalue = e.target.value;
                  setSearchString(searchvalue?.trim());
                }}
                type="text"
                placeholder="Search by Name, Email"
                className="conty_header_search_input"
              />
            </div>
          </div>
          <div className="flex space-x-10">
            {/* {!listView && (
              <label className="flex items-center">
                <input
                  type="checkbox"
                  id="selectAll"
                  className="mr-2 cursor-pointer"
                  checked={
                    Tasks.length > 0 && selectedTasks.length === Tasks.length
                  }
                  onChange={handleSelectAll}
                />
                <span className="text-gray-800 font-medium">Select All</span>
              </label>
            )} */}
            <div className="flex overflow-hidden w-max shadow">
              {/* List View Button - Active */}
              <button className={`cursor-pointer px-4 py-2 flex items-center justify-center ${listView ? "button_gen text-white" : "bg-gray-200 text-gray-600"} rounded-sm`} onClick={() => setListView(true)} title="Switch to list view">
                <i className="fas fa-list"></i>
              </button>

              <button className={`cursor-pointer px-4 py-2 flex items-center justify-center ${!listView ? "button_gen text-white" : "bg-gray-200 text-gray-600"} rounded-sm`} onClick={() => setListView(false)} title="Switch to grid view">
                <i className="fas fa-th"></i>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-gray-700">Sort By</label>
              <div className="relative">
                <select
                  id="language"
                  name="language"
                  onChange={(e) => {
                    console.log("sort by ", e.target.value);
                    if (e.target.value == "asc" || e.target.value == "desc") {
                      setSelectedOrder(e.target.value);
                      setOrder_by("");
                    } else {
                      setSelectedOrder("");
                      setOrder_by("e.target.value");
                    }
                  }}
                  className="block w-50 px-4 py-2 text-sm border rounded-xl appearance-none bg-white border-gray-300 text-gray-700 focus:outline-none"
                >
                  {SortData?.map((option, index) => (
                    <option key={index} value={option.code}>
                      {option.name}
                    </option>
                  ))}
                </select>
                <i className="fas fa-chevron-down absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"></i>
              </div>
            </div>
          </div>
        </div>
        {listView ? (
          <TableWithFilters
            data={Tasks}
            columns={[
              {
                label: "OJT Task ID",
                value: "id",
                width: "10",
              },
              {
                label: "Title",
                width: "40",

                renderCell: (row, index) => {
                  return (
                    <div
                      onClick={() => {
                        router.push(`/dashboard/OJT-Tracker/${row.slug}`);
                      }}
                    >
                      {row.title}
                    </div>
                  );
                },
              },
              {
                label: "Learner Name",
                value: "learnerName",
                width: "10",
              },
              {
                label: "Instructor Name",
                value: "instructorName",
                width: "10",
              },

              {
                label: "Language",
                value: "language",
                width: "10",
              },
              {
                label: "Status",
                width: "20",

                renderCell: (row, index) => {
                  const status = row.status || "In progress";
                  const isComplete = status.toLowerCase() === "complete" || status.toLowerCase() === "completed";
                  const color = isComplete ? "bg-green-500" : "bg-yellow-400";
                  const displayStatus = isComplete ? "Completed" : "In progress";
                  
                  return (
                    <div className="flex items-center space-x-2">
                      <span className={`w-3 h-3 rounded-full ${color}`}></span>
                      <span className="text-sm font-medium text-gray-800">{displayStatus}</span>
                    </div>
                  );
                },
              },
            ]}
          />
        ) : (
          <div className="grid grid-cols-3 md:grid-cols-3 xl:grid-cols-3 gap-4">
            {Tasks?.map((question, i) => {
              return (
                <QDetailsCard
                  isSelected={selectedTasks?.includes(question.id)}
                  handleTaskselector={handleTaskselector}
                  key={`card_${i}`}
                  id={question.id}
                  data={question}
                  subHeaderdata={subHeaderdata}
                  onEdit={() => {
                    console.log(question);
                    router.push(`/dashboard/OJT-Tracker?slug=${question.slug}`);
                    //  router.push({ pathname: "/dashboard/question-page",
                    //   query: {editmode:true, qData: question }});
                  }}
                ></QDetailsCard>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
