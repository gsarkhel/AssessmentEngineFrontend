import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";

export const getAllQuestionBanksApi = async (session, params) => {
  const res = await instance.get(`${endpoints.questionBank}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    params: params,
  });
  return res.data;
};

export const getQuestionBankApi = async (session, slug) => {
  const res = await instance.get(`${endpoints.questionBank}/${slug}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const getAllQuestionsApiWithQuestionBankId = async (session,slug, params) => {
  console.log('getAllQuestionsApiWithQuestionBankId session ---> ', session);
  // Don't manually set Authorization header - let axios interceptor handle it
  // The interceptor will fetch the SSO token from Workday session if available
  // This ensures we always use the latest token (SSO token after SSO login)
  const res = await instance.get(`${endpoints.questions}`, {
    params: params,
  });
  return res.data;
};
// Alias for backward compatibility
export const getQuestionBankBySlugApi = getQuestionBankApi;

// Get questions from a specific question bank
export const getQuestionBankQuestionsApi = async (session, slug, params = {}) => {
  const url = `${endpoints.questionBankQuestions.replace('{slug}', slug)}`;
  console.log("🔍 Question Bank API - URL:", url);
  console.log("🔍 Question Bank API - Slug:", slug);
  console.log("🔍 Question Bank API - Params:", params);
  console.log("🔍 Question Bank API - Session token:", session?.accessToken ? `${session.accessToken.substring(0, 20)}...` : 'None');
  
  const res = await instance.get(url, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    params: params,
  });
  return res.data;
};

export const createQuestionBankApi = async (session, payload) => {
  const res = await instance.post(endpoints.questionBank, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const updateQuestionBankApi = async (session, slug, payload) => {
  const res = await instance.put(`${endpoints.questionBank}/${slug}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

// Alias for backward compatibility
export const updateQuestionBankBySlugApi = updateQuestionBankApi;

export const deleteQuestionBankApi = async (session, payload) => {
  const res = await instance.delete(`${endpoints.questionBank}`, {
    data: { slugs: payload },
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const getQuestionBankAuditTrailApi = async (session, slug) => {
  const res = await instance.get(`${endpoints.questionBank}/${slug}/audit-trail`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

// Export questions in client template format
export const exportQuestionsClientTemplateApi = async (session, params = {}) => {
  const queryParams = {};
console.log(params , 'params exportQuestionsClientTemplateApi')
  
  // Add optional parameters if provided
  if (params.question_bank_id !== undefined) {
    queryParams.question_bank_id = params.question_bank_id;
  }
  if (params.type) {
    queryParams.type = params.type;
  }
  if (params.language) {
    queryParams.language = params.language;
  }
  if (params.tags) {
    queryParams.tags = params.tags;
  }
  if(params.question_groupids && Array.isArray(params.question_groupids)){
    queryParams.question_groupids = params.question_groupids.join(',');
  }
console.log(queryParams , 'queryParams ')
  const res = await instance.get(endpoints.exportQuestionsClientTemplate, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    params: queryParams,
    responseType: 'blob', // Set response type to blob for file downloads
  });
  return res.data;
};

// Legacy function for backward compatibility
export const getQuestionBanks = async (session, payload) => {
  const params = {
    search: payload?.search || "",
    per_page: payload?.per_page || "10",
    page: payload?.page || "1",
    order_by: payload?.order_by || "",
    order_direction: payload?.order_direction || "",
  };
  const res = await instance.get(endpoints.questionBank, {
    params: params,
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};
