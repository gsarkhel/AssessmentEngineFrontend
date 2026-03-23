import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";

export const getAllOJTTask_ListsApi = async (session, params) => {
  const res = await instance.get(`${endpoints.OJTTask_List}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    params: params,
  });
  return res.data;
};

export const getOJTTask_ListApi = async (session, slug) => {
  console.log(session, slug);
  const res = await instance.get(`${endpoints.OJTTask_List}/${slug}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const createOJTTask_ListApi = async (session, payload) => {
  const res = await instance.post(endpoints.OJTTask_List, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const updateOJTTask_ListApi = async (session, slug, payload) => {
  const res = await instance.put(`${endpoints.OJTTask_List}/${slug}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const NewUpdateOJTTask_ListApi = async (session, id, payload) => {
  const res = await instance.put(`${endpoints.NewUpdateOJTTask_List}/${id}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};
export const deleteOJTTask_ListApi = async (session, payload) => {
  console.log(session, payload);
  const res = await instance.delete(`${endpoints.OJTTask_List}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    data: { ids: payload }, // This is the correct place for the body of DELETE request
  });
  return res.data;
};

export const getOJTTask_Lists = async (session, payload) => {
  const params = {
    search: payload?.search || "",
    per_page: payload?.per_page || "10",
    page: payload?.page || "1",
    order_by: payload?.order_by || "",
    order_direction: payload?.order_direction || "asc",
  };
  const res = await instance.get(endpoints.OJTTask_List, {
    params: params,
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const updateOJTStatus = async (session, payload) => {
  console.log(session, payload);
  const res = await instance.post(`${endpoints.OJTStatus}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    // This is the correct place for the body of DELETE request
  });
  return res.data;
};

export const publishOJT = async (session, id, packageType = "both", customId = null) => {
  const res = await instance.patch(
    `${endpoints.OJTPublish?.replace("{id}", id)}`,
    {
      published: true,
      publishAs: packageType // "learner", "instructor", or "both"
    },
    {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
      responseType: 'blob', // Set response type to blob for zip file
    }
  );
  // return res.data;
  // console.log(res.data);
  console.log(customId, id, packageType);
  // Extract filename from response headers or use default
  const contentDisposition = res.headers['content-disposition'];
  let filename = `OJT-${customId || id}-published_${packageType}.zip`; // default filename
  
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, '');
    }
  }
  
  // Create blob and download
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Browser APIs are not available. This function must be called from the client side.');
  }
  
  const blob = new Blob([res.data], { type: 'application/zip' });
  const url = window.URL.createObjectURL(blob);
  
  // Create invisible link and trigger download
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = url;
  link.download = filename;
  
  // Append to body, click, and remove immediately
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up the URL
  window.URL.revokeObjectURL(url);
  
  return { success: true, message: 'OJT Task List published and downloaded successfully' };
};

export const getOJTTaskListAuditTrailApi = async (session, tasklistId) => {
  const res = await instance.get(`${endpoints.OJTTask_List}/${tasklistId}/audit-trail`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};
export const exportOJTMainList = async (session, paramOjt={}, customId = null) => {
 
  const res = await instance.get(endpoints.OJTExportMain, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    params: paramOjt,
    responseType: 'blob', // Set response type to blob for Excel file
  });
  
  // Extract filename from response headers or use default
  const contentDisposition = res.headers['content-disposition'];
  // If customId is provided (exactly one item selected), use it in filename
  // Otherwise use default MainList filename
  let filename = customId ? `OJT-${customId}-export.xlsx` : `OJT-MainList-export.xlsx`;
  
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, '');
    }
  }
  
  // Create blob and download
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Browser APIs are not available. This function must be called from the client side.');
  }
  
  const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  
  // Create invisible link and trigger download
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = url;
  link.download = filename;
  
  // Append to body, click, and remove immediately
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up the URL
  window.URL.revokeObjectURL(url);
  
  return { success: true, message: 'OJT List exported successfully' };
};
export const exportOJTTaskList = async (session, tasklistId, exportParams = {}, customId = null) => {
  const res = await instance.get(
    `${endpoints.OJTExport?.replace("{id}", tasklistId)}`,
    {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
      },
      params: {
        ojt_tasklist_id: tasklistId,
        ...exportParams, // Spread additional params like selected_tasks
      },
      responseType: 'blob', // Set response type to blob for Excel file
    }
  );

  // Extract filename from response headers or use default
  const contentDisposition = res.headers['content-disposition'];
  let filename = `OJT-TaskList-${customId||tasklistId}-export.xlsx`; // default filename
  
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch && filenameMatch[1]) {
      filename = filenameMatch[1].replace(/['"]/g, '');
    }
  }
  
  // Create blob and download
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Browser APIs are not available. This function must be called from the client side.');
  }
  
  const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  
  // Create invisible link and trigger download
  const link = document.createElement('a');
  link.style.display = 'none';
  link.href = url;
  link.download = filename;
  
  // Append to body, click, and remove immediately
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up the URL
  window.URL.revokeObjectURL(url);
  
  return { success: true, message: 'OJT Task List exported successfully' };
};

export const importOJTTemplateApi = async (session, formData, tasklist_id) => {
  const res = await instance.post(`${endpoints.OJTImport}`, formData, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
      "Content-Type": "multipart/form-data",
    },
    params: {
      tasklist_id: tasklist_id
    }
  });
  return res.data;
};

// Preview import - returns OJT tasks without saving to database
export const previewImportOJTTemplateApi = async (session, formData, tasklist_id) => {
  const res = await instance.post(`${endpoints.OJTImport}`, formData, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
      "Content-Type": "multipart/form-data",
    },
    params: {
      tasklist_id: tasklist_id
    }
  });
  return res.data;
};

// Confirm import - executes the previewed import
export const confirmImportOJTTemplateApi = async (session, payload, tasklist_id) => {
  // preview_id must be in payload as "preview_id"
  const preview_id = payload?.preview_id;
  if (!preview_id) {
    throw new Error("Missing preview_id for OJT confirm import.");
  }
  const res = await instance.post(
    `/api/ojt-tasks/import-client-template/${preview_id}/confirm`,
    payload,
    {
      headers: {
        // Don't manually set Authorization header - let axios interceptor handle it
        "Content-Type": "application/json",
      },
      params: {
        tasklist_id: tasklist_id
      }
    }
  );
  return res.data;
};