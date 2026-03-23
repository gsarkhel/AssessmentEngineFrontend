"use client";
import Button from "@/components/Button";
import DropdownWithTags from "@/components/DropdownWithTags";
import InputBox from "@/components/InputBox";
import TableWithFilters from "../../components/TableWithFilters";
import { getLanguages } from "@/modules/global/api";
import { useRef } from "react";
import {
  createQuestionBankApi,
  getQuestionBankBySlugApi,
  updateQuestionBankBySlugApi,
} from "@/modules/question-bank/api";
import {
  hideLoader,
  setBackNavigation,
  showLoader,
} from "@/store/slices/global";
import { useSession } from "next-auth/react";
import { useAuthMethod } from "@/app/hooks/useAuthMethod";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";

const OJTdata = {
  title: "Lorem ipsum dolor sit amet",
  learnerName: " learner 1",
  instructorName: "Instructor 1",
  id: "OJT 1",
  data: [
    {
      id: "OJT 1",
      title: "Lorem ipsum dolor sit amet",
      description: " description Lorem ipsum dolor sit amet",
      learnerStatus: "Completed",
      instructorStatus: "Approved",
    },
    {
      id: "OJT 1",
      title: "Lorem ipsum dolor sit amet",
      description: " description Lorem ipsum dolor sit amet",
      learnerStatus: "Completed",
      instructorStatus: "Approved",
    },
    {
      id: "OJT 1",
      title: "Lorem ipsum dolor sit amet",
      description: " description Lorem ipsum dolor sit amet",
      learnerStatus: "Completed",
      instructorStatus: "Rejected",
    },
    {
      id: "OJT 1",
      title: "Lorem ipsum dolor sit amet",
      description: " description Lorem ipsum dolor sit amet",
      learnerStatus: "Completed",
      instructorStatus: "Pending",
    },
    {
      id: "OJT 1",
      title: "Lorem ipsum dolor sit amet",
      description: " description Lorem ipsum dolor sit amet",
      learnerStatus: "Not Started",
      instructorStatus: "",
    },
  ],
};
export default function page({ params }) {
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
  const { slug } = React.use(params);
  const [isEdit, setIsEdit] = useState(false);
  const [bank, setBank] = useState(null);
  const [languages, setLanguages] = useState([]);
  const [selecredLang, setSelectedLang] = useState([]);
  console.log(slug);
  const router = useRouter();
  const dispatch = useDispatch();

  const [questions, setQuestions] = useState(OJTdata);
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
  const addQuestion = () => setQuestions([...questions, OJTdata]);
  const updateQuestion = (index, value) => {
    const updated = [...questions];
    updated[index] = value;
    setQuestions(updated);
  };
  const removeQuestion = (index) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const languagesLoaded = useRef(false);

  useEffect(() => {
    dispatch(
      setBackNavigation({ isBackEnable: true, label: "OJT Task List Tracker" })
    );
    if (slug === "create") setIsEdit(false);
    else {
      const apiSession = getApiSession();
      if (apiSession) {
        setIsEdit(true);
        if (bank == null) getBankDetails();
      }
    }
    // Only load languages once when session is first available
    if (session && !languagesLoaded.current) {
      getAllLanguages();
      languagesLoaded.current = true;
    }
  }, [isAuthenticated, userInfo]);

  const getBankDetails = async () => {
    // dispatch(showLoader());
    // const apiSession = getApiSession();
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }
    await getQuestionBankBySlugApi(apiSession, slug);
    // setBank({
    //   name: res?.data?.name,
    //   description: res?.data?.description,
    // });
    // dispatch(hideLoader());
  };

  const getAllLanguages = async () => {
    const res = await getLanguages(session);
    setLanguages(res);
  };

  const createNewBank = async () => {
    dispatch(showLoader());
    if (isEdit) {
      const apiSession = getApiSession();
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }
    await updateQuestionBankBySlugApi(apiSession, slug, bank);
    } else {
      // const payload = { ...bank, language_ids: selecredLang?.map((l) => l.id) };
      // console.log(payload);
      const apiSession = getApiSession();
    if (!apiSession) {
      console.error('❌ No valid session available for API calls');
      return;
    }
    await createQuestionBankApi(apiSession, bank);
    }
    dispatch(hideLoader());
    router.back();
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
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-4 flex-wrap">
        {/* Left: ID and Title */}
        <div className="flex items-center space-x-2">
          <span className="bg-gray-500 text-white px-4 py-1 rounded-full text-sm font-medium">
            {OJTdata.id}
          </span>
          <h2 className="text-xl font-medium">{OJTdata.title}</h2>
        </div>

        {/* Right: Sorting */}
        <div className="flex items-center gap-2 mt-2 md:mt-0">
          <label className="text-sm font-semibold text-gray-700">Sort By</label>
          <div className="relative w-50">
            <select
              id="sort"
              name="sort"
              onChange={(e) => {
                const val = e.target.value;
                console.log("sort by", val);
                if (val === "asc" || val === "desc") {
                  setSelectedOrder(val);
                  setOrder_by("");
                } else {
                  setSelectedOrder("");
                  setOrder_by(val);
                }
              }}
              className="block w-full px-4 py-2 text-sm border rounded-xl appearance-none bg-white border-gray-300 text-gray-700 focus:outline-none"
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

      <div className="question_dashboard" style={{ overflowY: "auto" , height: "calc(100vh - 100px)"}}>
        <div className="flex justify-between items-center mb-4">
          <div className="h-7 py-5 my-5 flex items-center justify-center bg-gray-100 border border-gray-300 text-sm px-4 py-3 rounded shadow-sm w-full ">
            <div className="flex items-center space-x-2 gap-10">
              <div>
                <span> Learner Name:</span>
                <span className="font-bold">{OJTdata.learnerName}</span>
              </div>
              <div>
                <span> Instructor Name:</span>

                <span className="font-bold">{OJTdata.instructorName}</span>
              </div>
            </div>
          </div>
        </div>

        <TableWithFilters
        isCheckBox = {false}
          data={questions.data}
          columns={[
            {
              label: "OJT Task ID",
              value: "id",
            },
            {
              label: "Title",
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
              label: "Description",
              value: "description",
            },
            {
              label: "Status Learner ",
              renderCell: (row, index) => {
                const color =
                  row.learnerStatus === "Completed" ? "bg-green-500" : "bg-gray-400";
                return (
                  <div className="flex items-center space-x-2">
                    <span className={`w-3 h-3 rounded-full ${color}`}></span>
                    <span className="text-sm font-medium text-gray-800">
                      {row.learnerStatus}
                    </span>
                  </div>
                );
              },
            },
            {
              label: "Status Instructor",
              renderCell: (row, index) => {
                const color =
                  row.instructorStatus === "Approved"
                    ? "bg-green-100"
                    : row.instructorStatus === "Pending"
                    ? "bg-yellow-100"
                    : "bg-red-100";
                const bordercolor =
                  row.instructorStatus === "Approved"
                    ? "green-400"
                    : row.instructorStatus === "Pending"
                    ? "yellow-400"
                    : "red-400";
                return (
                  <div className="flex items-center space-x-2">
                   {row.instructorStatus &&  <span
                      className={`p-1 rounded-md text-sm font-medium text-${bordercolor} ${color} border-2 border-${bordercolor}  `}
                    >
                      {row.instructorStatus}
                    </span>}
                  </div>
                );
              },
            },
          ]}
        />
      </div>
    </div>
  );
}
