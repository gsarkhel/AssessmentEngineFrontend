// Dashboard data object for Product Launch Marketing Plan (OJTTL0001)
const dashboardData = {
  // Plan Information
  planInfo: {
    id: "OJTTL0001",
    title: "Product Launch Marketing Plan",
    fullTitle: "OJTTL0001 Product Launch Marketing Plan"
  },

  // Action Buttons
  actions: [
    {
      id: "instructor-tracker",
      label: "Instructor Task Tracker",
      type: "button",
      icon: "arrow-right"
    },
    {
      id: "add-report",
      label: "Add Report to Schedule",
      type: "button"
    },
    {
      id: "export",
      label: "Export",
      type: "dropdown",
      icon: "dropdown-arrow"
    }
  ],

  // Key Metrics Cards
  metrics: [
    {
      id: "total-targeted-students",
      value: 150,
      label: "Total Targeted Students",
      color: "green",
      type: "number"
    },
    {
      id: "avg-completion-time",
      value: "2.5hrs",
      label: "Avg. Completion Time",
      color: "blue",
      type: "duration"
    },
    {
      id: "total-completed",
      value: 120,
      label: "Total Completed",
      color: "blue",
      type: "number"
    },
    {
      id: "total-incomplete",
      value: 30,
      label: "Total Incomplete",
      color: "red",
      type: "number"
    }
  ],

  // Time Spent Per Task (Horizontal Bar Chart)
  timeSpentChart: {
    title: "Time Spent Per Task",
    type: "horizontal-bar",
    xAxis: {
      label: "Hours",
      min: 0,
      max: 5,
      unit: "hours"
    },
    yAxis: {
      label: "Tasks"
    },
    data: [
      {
        task: "Market Research & Analysis",
        hours: 3,
        color: "blue"
      },
      {
        task: "Define Target Audience",
        hours: 2,
        color: "blue"
      },
      {
        task: "Develop Key Messaging",
        hours: 4,
        color: "blue"
      },
      {
        task: "Create Content Calendar",
        hours: 2.5,
        color: "blue"
      },
      {
        task: "Design Promotional Materials",
        hours: 5,
        color: "blue"
      },
      {
        task: "Plan Social Media Campaign",
        hours: 3.5,
        color: "blue"
      },
      {
        task: "Coordinate with Sales Team",
        hours: 2,
        color: "blue"
      }
    ]
  },

  // Overall Task List Completion Rate (Donut Chart)
  completionChart: {
    title: "Overall Task List Completion Rate",
    type: "donut",
    data: [
      {
        label: "Completed Tasks",
        value: 120,
        percentage: 80,
        color: "green"
      },
      {
        label: "Incomplete Tasks",
        value: 30,
        percentage: 20,
        color: "red"
      }
    ],
    total: 150,
    legend: [
      {
        label: "Completed Tasks",
        color: "green"
      },
      {
        label: "Incomplete Tasks",
        color: "red"
      }
    ]
  },

  // Task Details Section
  taskDetails: {
    title: "Task Details",
    hasSearch: true,
    columns: [
      { key: "id", label: "ID", sortable: true },
      { key: "title", label: "Title", sortable: true },
      { key: "taskListsName", label: "Task Lists Name", sortable: true },
      { key: "learnerComplete", label: "Learner Complete", sortable: true },
      { key: "learnerIncomplete", label: "Learner Incomplete", sortable: true },
      { key: "instructorComplete", label: "Instructor Complete", sortable: true },
      { key: "instructorIncomplete", label: "Instructor Incomplete", sortable: true }
    ],
    data: [
      {
        id: "OJTT0001",
        title: "Market Research & Analysis",
        taskListsName: "Product Launch Marketing Plan",
        learnerComplete: 140,
        learnerIncomplete: 10,
        instructorComplete: 135,
        instructorIncomplete: 5,
        totalLearners: 150,
        totalInstructors: 140
      },
      {
        id: "OJTT0002",
        title: "Define Target Audience",
        taskListsName: "Product Launch Marketing Plan",
        learnerComplete: 138,
        learnerIncomplete: 2,
        instructorComplete: 138,
        instructorIncomplete: 0,
        totalLearners: 140,
        totalInstructors: 138
      },
      {
        id: "OJTT0003",
        title: "Develop Key Messaging",
        taskListsName: "Product Launch Marketing Plan",
        learnerComplete: 130,
        learnerIncomplete: 8,
        instructorComplete: 125,
        instructorIncomplete: 5,
        totalLearners: 138,
        totalInstructors: 130
      },
      {
        id: "OJTT0004",
        title: "Create Content Calendar",
        taskListsName: "Product Launch Marketing Plan",
        learnerComplete: 125,
        learnerIncomplete: 5,
        instructorComplete: 125,
        instructorIncomplete: 0,
        totalLearners: 130,
        totalInstructors: 125
      },
      {
        id: "OJTT0005",
        title: "Design Promotional Materials",
        taskListsName: "Product Launch Marketing Plan",
        learnerComplete: 115,
        learnerIncomplete: 10,
        instructorComplete: 110,
        instructorIncomplete: 5,
        totalLearners: 125,
        totalInstructors: 115
      }
    ]
  },

  // Learner Assigned Section
  learnerAssigned: {
    title: "Learner Assigned",
    hasSearch: true,
    columns: [
      { key: "id", label: "ID", sortable: true },
      { key: "learnerName", label: "Learner Name", sortable: true },
      { key: "taskListsName", label: "Task Lists Name", sortable: true },
      { key: "assignDate", label: "Assign Date", sortable: true },
      { key: "startDate", label: "Start Date", sortable: true },
      { key: "endDate", label: "End Date", sortable: true },
      { key: "learnerStatus", label: "Learner Status", sortable: true },
      { key: "instructorStatus", label: "Instructor Status", sortable: true }
    ],
    data: [
      {
        id: "LR0001",
        learnerName: "Alice Johnson",
        taskListsName: "Product Launch Marketing Plan",
        assignDate: "2025-03-01",
        startDate: "2025-03-05",
        endDate: null, // Representing '-' as null
        learnerStatus: "In Progress",
        instructorStatus: "Pending",
        statusColor: {
          learner: "orange",
          instructor: "gray"
        }
      },
      {
        id: "LR0002",
        learnerName: "Bob Williams",
        taskListsName: "Product Launch Marketing Plan",
        assignDate: "2025-03-01",
        startDate: "2025-03-05",
        endDate: "2025-06-05",
        learnerStatus: "Completed",
        instructorStatus: "Accepted",
        statusColor: {
          learner: "green",
          instructor: "blue"
        }
      },
      {
        id: "LR0003",
        learnerName: "Carol Davis",
        taskListsName: "Product Launch Marketing Plan",
        assignDate: "2025-03-01",
        startDate: "2025-03-05",
        endDate: null,
        learnerStatus: "In Progress",
        instructorStatus: "Pending",
        statusColor: {
          learner: "orange",
          instructor: "gray"
        }
      },
      {
        id: "LR0004",
        learnerName: "David Miller",
        taskListsName: "Product Launch Marketing Plan",
        assignDate: "2025-03-01",
        startDate: "2025-03-05",
        endDate: "2025-06-05",
        learnerStatus: "Completed",
        instructorStatus: "Completed",
        statusColor: {
          learner: "green",
          instructor: "green"
        }
      },
      {
        id: "LR0005",
        learnerName: "Eve Wilson",
        taskListsName: "Product Launch Marketing Plan",
        assignDate: "2025-03-01",
        startDate: "2025-03-05",
        endDate: null,
        learnerStatus: "In Progress",
        instructorStatus: "Pending",
        statusColor: {
          learner: "orange",
          instructor: "gray"
        }
      }
    ]
  },

  // Status Options for Dropdowns
  statusOptions: {
    learner: [
      { value: "In Progress", label: "In Progress", color: "orange" },
      { value: "Completed", label: "Completed", color: "green" },
      { value: "Not Started", label: "Not Started", color: "gray" }
    ],
    instructor: [
      { value: "Pending", label: "Pending", color: "gray" },
      { value: "Accepted", label: "Accepted", color: "blue" },
      { value: "Completed", label: "Completed", color: "green" },
      { value: "Rejected", label: "Rejected", color: "red" }
    ]
  },

  // Calculated Summary
  summary: {
    totalTasks: 150,
    completedTasks: 120,
    incompleteTasks: 30,
    completionRate: 80,
    averageCompletionTime: "2.5hrs",
    totalTimeSpent: 22, // Sum of all task hours
    totalLearners: 5,
    learnersInProgress: 3,
    learnersCompleted: 2,
    totalInstructors: 5,
    instructorsPending: 3,
    instructorsAccepted: 1,
    instructorsCompleted: 1
  },

  // Chart Configuration
  chartConfig: {
    timeSpentChart: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: {
          beginAtZero: true,
          max: 5,
          title: {
            display: true,
            text: 'Hours'
          }
        },
        y: {
          title: {
            display: true,
            text: 'Tasks'
          }
        }
      }
    },
    completionChart: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom'
        }
      }
    }
  }
};

// Export for use in components
export default dashboardData;

// Alternative export for CommonJS
module.exports = dashboardData;
