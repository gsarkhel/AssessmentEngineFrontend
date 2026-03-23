export const endpoints = {
  admin: "/api/admin",
  users: "/api/users",
  allUsers: "/api/all-users",
  roles: "/api/roles",
  assignRole: "/api/assign-role",
  removeRole: "/api/remove-role",
  getProfile: "/api/me",
  workdayWorkers: "/api/workday/sync",
  workdaySyncStatus: "/api/workday/sync-status",
  locations: "/api/locations",
  assignLocations: "/api/assign-locations",
  assignUsers: "/api/manager/assign-users",
  assignOJTs: "/api/instructor/assign-ojts",
  questionBank: "/api/question-banks",
  questionBankQuestions: "/api/question-banks/{slug}/questions",
  languages: "/api/languages",
  questions: "/api/questions",
  assignToBank: "/api/questions/assign-to-bank",
  OJTTask: "/api/ojt-tasks",
  OJTTask_List: "/api/ojt-tasklists",
  NewUpdateOJTTask_List: "/api/ojt-task-lists",
  asignToTaskList: "/api/ojt-tasks/assign-to-tasklist",
  removeFromTaskList: "/api/ojt-tasks/remove-from-tasklist",
  OJTStatus: "/api/ojt-tasklists/update-status",
  OJTPublish: "/api/ojt-tasklists/{id}/publish",
  OJTExport: "/api/ojt-tasks/export-ojt-tasks-client-template",
  OJTExportMain: "/api/ojt-tasklists/export-ojt-tasklists-client-template",
  assessment: "/api/assessments",
  assessmentStatus: "/api/assessments/update-status",
  publishAssessment: "/api/assessments/{slug}/publish",
  removeFromBank: "/api/questions/remove-from-bank",
  getMediaFileSteem: "/api/media/stream/",
  deleteMediaFileSteem: "/api/users/{id}/profile-image",
  uploadGlobalMedia:"/api/media/upload",
  deleteGlobalMedia:"/api/media/delete/",
  exportClientTemplate: "/api/export-client-template",
  exportQuestionsClientTemplate: "/api/export-questions-client-template",
  importClientTemplate: "/api/questions/import-client-template",
  previewImportClientTemplate: "/api/questions/import-client-template/confirm",
  OJTImport: "/api/ojt-tasks/import-client-template",
  
  // Report API endpoints
  reports: {
    // assessmentLearnerEmailList: "/api/reports/assessment/{assessment_id}/learner-emails",
    assessmentLearnerEmailList: "/api/reports/get-email",
    assessmentsSelectType: "/api/reports/assessments/select-type",
    
    search: "/api/reports/search",
    emailSchedules: "/api/email-schedules",
    
    // Assessment dashboard and export endpoints
    assessmentDashboard: "/api/reports/assessment/{assessment_id}/dashboard",
    AssessmentlearnerDashboard: "/api/reports/assessment/{assessment_id}/dashboard/{learner_id}",
    AssessmentlearnerDashboardByAttempt: "/api/reports/assessment/{assessment_id}/dashboard/{learner_id}/{attempt_id}",
    assessmentExport: "/api/reports/assessment/{assessment_id}/export",
    learnerAssessmentExport: "/api/reports/assessment/{assessment_id}/{learner_id}/export",
    learnerExport: "/api/reports/learner/{learner_id}/export",
    
    // Additional assessment data endpoints
    assessmentLearners: "/api/reports/assessment/{assessment_id}/learners",
    assessmentQuestions: "/api/reports/assessment/{assessment_id}/questions",
    assessmentCharts: "/api/reports/assessment/{assessment_id}/charts",
    assessmentQuestionStatistics: "/api/reports/assessment/{assessment_id}/question/{question_id}/statistics",

    // OJT report endpoints
    ojtSelectType: "/api/reports/ojt/select-type",
    ojtDashboard: "/api/reports/ojt/{tasklist_id}/dashboard",
    ojtTasklistExport: "/api/reports/ojt/{tasklist_id}/export",
    ojtLearnerDashboard: "/api/reports/ojt/{ojt_tasklist_id}/dashboard/{learner_id}",
    ojtLearnerExport: "/api/reports/ojt/{tasklist_id}/{learner_id}/export",
    ojtInstructorTaskTracker: "/api/reports/ojt/instructor-task-tracker",
    instructorList: "/api/reports/ojt/{tasklist_id}/instructors",
    ojtInstructorTaskTrackerExport: "/api/reports/ojt/instructor-task-tracker/{instructor_id}/export",


    addAssessmentLearnerAttempts: "/api/reports/assessment/{assessment_id}/learner/{learner_id}/add-attempts",

    // Learner report endpoints
    learnerSelectType: "/api/reports/learner/select-type",
    learnerDashboard: "/api/reports/learner/{learner_id}/dashboard",
    learnerAssessmentDashboard: "/api/reports/learner/{learner_id}/dashboard/{assessment_id}",
    learnerOjtTaskDashboard: "/api/reports/learner/{learner_id}/dashboard/{ojt_task_id}"
  }
};
