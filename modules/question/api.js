import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";

export const getAllQuestionsApi = async (session, params) => {
  console.log('getAllQuestionsApi session ---> ', session);
  // Don't manually set Authorization header - let axios interceptor handle it
  // The interceptor will fetch the SSO token from Workday session if available
  // This ensures we always use the latest token (SSO token after SSO login)
  const res = await instance.get(`${endpoints.questions}`, {
    params: params,
  });
  return res.data;
};

export const getQuestionApi = async (session, slug) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.get(`${endpoints.questions}/${slug}`);
  return res.data;
};

export const getMyProfileApi = async (session) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  // The interceptor will fetch the SSO token from Workday session if available
  // This ensures we always use the latest token (SSO token after SSO login)
  const res = await instance.get(endpoints.getProfile);
  return res.data;
};

export const createQuestionApi = async (session, payload) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.post(endpoints.questions, payload);
  return res.data;
};

export const updateQuestionApi = async (session, groupId, payload) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.put(`${endpoints.questions}/group/${groupId}`, payload);
  return res.data;
};

export const deleteQuestionApi = async (session, slugs) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.delete(`${endpoints.questions}`, {
    data: { slugs: slugs },
  });
  return res.data;
};

export const uploadQuestionMediaApi = async (session, payload) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  // Note: multipart/form-data Content-Type is set automatically by axios when using FormData
  const res = await instance.post(`${endpoints.questions}/upload-media`, payload, {
    headers: {
      "content-type": "multipart/form-data",
    },
  });
  return res.data;
};

export const deleteQuestionMediaApi = async (session, slug) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.delete(`${endpoints.questions}/delete-media`);
  return res.data;
};

export const AssignToBankApi = async (session, payload) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.post(`${endpoints.assignToBank}`, payload);
  return res.data;
};

export const RemoveFromBankApi = async (session, payload) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.post(`${endpoints.removeFromBank}`, payload);
  return res.data;
};
export const getQuestionAuditTrailApi = async (session, slug) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.get(`${endpoints.questions}/${slug}/audit-trail`);
  return res.data;
};

export const exportClientTemplateApi = async (session, params = {}) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.get(endpoints.exportClientTemplate, {
    responseType: 'blob', // Set response type to blob for file downloads
  });
  return res.data;
};

export const importClientTemplateApi = async (session, formData) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  // Note: multipart/form-data Content-Type is set automatically by axios when using FormData
  const res = await instance.post(endpoints.importClientTemplate, formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
  return res.data;
};

// Preview import - returns questions without saving to database
export const previewImportClientTemplateApi = async (session, formData) => {
  // Don't manually set Authorization header - let axios interceptor handle it
  // Note: multipart/form-data Content-Type is set automatically by axios when using FormData
  const res = await instance.post(`${endpoints.previewImportClientTemplate}`, formData, {
    headers: {
      "content-type": "multipart/form-data",
    },
  });
  return res.data;
};

// Confirm import - executes the previewed import
export const confirmImportClientTemplateApi = async (session, payload) => {
  console.log(payload);
  // Don't manually set Authorization header - let axios interceptor handle it
  const res = await instance.post(`${endpoints.importClientTemplate}/confirm`, payload, {
    headers: {
      "Content-Type": "application/json",
    },
  });
  return res.data;
};

