import ToggleButton from "@/components/ToggleButton";
import { deleteUserApi, updateUserApi } from "@/modules/user/api";
import { hideLoader, showLoader } from "@/store/slices/global";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import { useDispatch } from "react-redux";

export default function UserRow({ user, index }) {
  const { data: session, status } = useSession();
  const [isActive, setIsActive] = useState(user?.is_active);
  const router = useRouter();
  console.log(session);
  const dispatch = useDispatch();
  const updateUser = async (user, flag) => {
    dispatch(showLoader());
    const payload = {
      name: user?.name,
      email: user?.email,
      role: user?.role?.name,
      is_active: flag,
    };

    await updateUserApi(session, payload, user?.id);
    dispatch(hideLoader());
  };

  return (
    <tr key={user?.id}>
      <td data-title="Sl. No.">{index + 1}</td>
      <td data-title="Name">
        <div
          onClick={() => {
            router.push("/dashboard/profile");
          }}
        >
          {user?.name}
        </div>
      </td>
      <td data-title="Email">{user?.email}</td>
      <td data-title="Role">{user?.role?.name}</td>
      <td data-title="Last Login">2025/03/19 14:32</td>
      <td data-title="Status">
        <ToggleButton
          toggleState={isActive}
          onToggle={(value) => {
            console.log(user.name, value);
            setIsActive(value);
            updateUser(user, value);
          }}
          id={"toggleBtn" + user?.id}
          text={isActive ? "Active" : "Inactive"}
        ></ToggleButton>
      </td>

      {user?.role?.id == 1 && (
        <td data-title="Action">
          {user?.role?.id == 1 && session?.user?.id != user?.id && (
            <div className="user_tbl_action_btn_ar">
              <a href="#" className="user_tbl_action_btn_ar_link">
                <i className="fas fa-eye"></i>
              </a>
              <Link href={`/dashboard/user-management/${user?.id}`} className="user_tbl_action_btn_ar_link">
                <i className="fas fa-edit"></i>
              </Link>
              <button
                onClick={() => {
                  deleteUserApi(session, user?.id);
                }}
                className="user_tbl_action_btn_ar_link color_red cursor-pointer"
              >
                <i className="fas fa-trash"></i>
              </button>
            </div>
          )}
        </td>
      )}
    </tr>
  );
}
