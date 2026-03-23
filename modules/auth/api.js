import axios from "@/lib/axios";

export const login = async (email, password) => {
  const res = await axios.post("/api/login", { email, password });
  return res.data;
};

export const getMe = async () => {
  const res = await axios.get("/me");
  return res.data;
};
