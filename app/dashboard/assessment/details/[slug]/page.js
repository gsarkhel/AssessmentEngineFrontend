"use client";
import React, { use, useEffect, useState } from "react";
import { getAssessmentBySlug, publishAssessment } from "@/modules/assessment/api";
import { useUnifiedSession } from "../../../../hooks/useUnifiedSession";

import Button from "@/components/Button";
import { useDispatch } from "react-redux";
import { setBackNavigation } from "@/store/slices/global";
import { setQuestionBanksInStore, setAssessmentFormInStore, resetAssessmentForm } from "@/store/slices/questionBank";
import { useRouter, useSearchParams } from "next/navigation";
import DropDownButton from "@/components/DropDownButton";
import NotificationBar from "@/components/NotificationBar";

export default function page({ params }) {
  const { slug } = use(params);
  const [assessment, setAssessment] = useState(null);
  const { session, isAuthenticated, isLoading, error, authMethod } = useUnifiedSession();
  
  
  const router = useRouter();
  const dispatch = useDispatch();
  const [notificationMsg, setNotificationMsg] = useState("");
  const [notificationShow, setNotificationShow] = useState(false);
  const searchParams = useSearchParams();

  useEffect(() => {
    dispatch(setBackNavigation({ label: "Assessment", isBackEnable: true }));

    const session = session;
    if (session) {
      getAssessmentBySlug(session, slug).then((res) => {
        setAssessment(res.data);
      });
    }
  }, [slug, session]);

  useEffect(() => {
    setNotificationShow(false);
    if (searchParams.has("msg")) {
      try {
        setNotificationMsg(searchParams.get("msg"));
        setNotificationShow(true);
      } catch (e) {
      }
    }
  }, [searchParams]);

  useEffect(() => {
    if (notificationShow) {
      const timer = setTimeout(() => {
        setNotificationShow(false);
      }, 5000);

      return () => {
        clearTimeout(timer);
      };
    }
  }, [notificationShow]);

  
  // Show loading while checking authentication
  if (isLoading) {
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
  if (!isAuthenticated) {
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 p-4 bg-white rounded-xl mb-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 min-w-0">
          <span
            style={{
              background: "#C0E0F6",
              color: "var(--qb-blue)",
            }}
            className="px-4 py-1 rounded-full text-center text-sm whitespace-nowrap"
          >
            {assessment?.custom_id}
          </span>
          <span style={{ fontFamily: "ROBOTO_M" }} className="text-sm sm:text-base truncate">
            {assessment?.title}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <div className="flex flex-wrap gap-2">
            <Button
              onClicked={async () => {
                try {
                  await publishAssessment(session, slug);
                  getAssessmentBySlug(session, slug).then((res) => {
                    setAssessment(res.data);
                  });
                  setNotificationMsg("Assessment published successfully");
                  setNotificationShow(true);
                } catch (error) {
                  setNotificationMsg(error?.response?.data?.message || error?.message || "Failed to publish assessment");
                  setNotificationShow(true);
                }
              }}
              classList="button_gen"
              id="openModalBtn"
              text={"Publish"}
            />
            <DropDownButton
              buttonText={"Export"}
              menu={["PDF", "CSV", "XLSX "]}
              onClickMenu={(value) => {
                setNotificationMsg(`Exporting assessment as ${value}`);
                setNotificationShow(true);
              }}
            />
            <Button
              onClicked={() => {
                dispatch(setQuestionBanksInStore([]));
                dispatch(setAssessmentFormInStore({}));
                dispatch(resetAssessmentForm());
                router.push("/dashboard/assessment/" + assessment?.slug);
              }}
              classList="button_gen"
              id="openModalBtn"
              icon={<i className="fas fa-edit"></i>}
              text="Edit"
            />
          </div>
        </div>
      </div>
      {notificationShow && (
        <NotificationBar
          text={notificationMsg}
          onclicked={() => {
            setNotificationShow(false);
          }}
        />
      )}
      <div className="bg-white rounded-xl p-4 sm:p-5 mt-2">
        <div className="mb-4">
          <p style={{ fontFamily: "ROBOTO_M" }} className="mb-2 text-sm sm:text-base">
            Description
          </p>
          <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">{assessment?.description}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mt-5">
          {[
            ...(assessment?.is_graded ? [
              {
                title: "Pass Score",
                value: `${assessment?.pass_score_percentage || 0} %`,
              },
              {
                title: "Attempt(s) Allowed",
                value: `${assessment?.attempt_limit || 0}`,
              },
              {
                title: "Time Limit (Min)",
                value: `${assessment?.time_limit_minutes || 0}`,
              },
            ] : []),
            {
              title: "Language",
              value: assessment?.languages?.map((i) => i.code)?.join(", ") || "",
            },
            {
              title: "Tags",
              value: assessment?.tags ? assessment.tags.split(",").filter(Boolean) : [],
            },
          ]?.map((item, index) => {
            return (
              <div key={index} className="bg-[#f6f6f6] rounded-xl h-[120px] p-4 flex flex-col">
                <p className="text-[#606060] text-xs mb-2 font-medium text-center">{item?.title}</p>
                <div className="flex-1 flex items-center justify-center">
                  {item?.title === "Tags" ? (
                    <div className="flex flex-wrap gap-1 justify-center items-center">
                      {Array.isArray(item.value) && item.value.length > 0 ? (
                        item.value.map((tag) => (
                          <div key={tag} className="bg-[#00847E] text-xs px-2 rounded-xl text-white uppercase py-0.5 whitespace-nowrap">
                            {tag}
                          </div>
                        ))
                      ) : (
                        <p className="text-lg" style={{ fontFamily: "ROBOTO_B" }}>
                          -
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className={`text-sm sm:text-base text-center break-words leading-tight ${item?.title === "Language" ? "max-w-full" : ""}`} style={{ fontFamily: "ROBOTO_B" }}>
                      {item?.value}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {assessment?.intro_media_url && (
          <div className="mt-5">
            {assessment?.intro_media_type === "video" && assessment?.intro_media_url ? (
              <video
                className="rounded-xl w-full h-48 sm:h-64 md:h-80 object-cover"
                controls
                src={`https://assessmentenginedev.mediantlabs.com/api/media/stream/${assessment.intro_media_url}`}
              >
                Your browser does not support the video tag.
              </video>
            ) : (
              <img
                className="rounded-xl w-full h-48 sm:h-64 md:h-80 object-cover"
                src={
                  assessment?.intro_media_type === "image" && assessment?.intro_media_url
                    ? `https://assessmentenginedev.mediantlabs.com/api/media/stream/${assessment.intro_media_url}`
                    : ""
                }
                alt="LOGO"
              />
            )}
          </div>
        )}
        <div className="flex justify-center mt-5">
          <Button
            onClicked={() => {
              router.push(`/dashboard/assessment/details/${slug}/preview`);
            }}
            classList="button_gen cursor-pointer w-full sm:w-auto"
            id="openModalBtn"
            text="Preview"
          />
        </div>
      </div>
    </div>
  );
}
