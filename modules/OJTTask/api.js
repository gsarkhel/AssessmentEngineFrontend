import { endpoints } from "@/app/utils/constants";
import instance from "@/lib/axios";

export const getAllOJTTasksApi = async (session, params) => {
  console.log(session, endpoints.OJTTask);
  const res = await instance.get(`${endpoints.OJTTask}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    params: params,
  });
  return res.data;
};

export const getOJTTaskApi = async (session, slug) => {
  const res = await instance.get(`${endpoints.OJTTask}/${slug}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const createOJTTaskApi = async (session, payload) => {
  const res = await instance.post(endpoints.OJTTask, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const updateOJTTaskApi = async (session, slug, payload) => {
  const res = await instance.put(`${endpoints.OJTTask}/group/${slug}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const updateOJTTaskApiWithId = async (session, id, payload) => {
  const res = await instance.put(`${endpoints.OJTTask}/${id}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};
export const deleteOJTTaskApi = async (session, payload) => {
  console.log(session, payload);
  const res = await instance.delete(`${endpoints.OJTTask}`, {
     data: { slugs: payload },
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const getOJTTaskStatusApi = async (session, payload) => {
  const res = await instance.post(`${endpoints.OJTTaskStatus}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const updateOJTTaskStatusApi = async (session, payload) => {
  const res = await instance.post(`${endpoints.OJTTaskStatus}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const getOJTTaskListApi = async (session, payload) => {
  const res = await instance.get(`${endpoints.OJTTask_List}`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    params: payload,
  });
  return res.data;
};

export const uploadOJTTaskMediaApi = async (session, payload) => {
  const res = await instance.post(`${endpoints.OJTTask}/upload-media`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
      "content-type": "multipart/form-data",
    },
  });
  return res.data;
};

export const deleteOJTTaskMediaApi = async (session, slug) => {
  const res = await instance.delete(`${endpoints.OJTTask}/delete-media`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const AssignToOJTTaskListApi = async (session, payload) => {
  const res = await instance.post(`${endpoints.asignToTaskList}`, payload, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
  });
  return res.data;
};

export const exportOJTClientTemplateApi = async (session) => {
  const res = await instance.get(`${endpoints.OJTTask}/export-client-template`, {
    headers: {
      // Don't manually set Authorization header - let axios interceptor handle it
    },
    responseType: 'blob', // Set response type to blob for file downloads
  });
  return res.data;
};