import DropDownList from "@/components/DropDownList";
import Input from "@/components/InputBox";
import Button from "@/components/Button";
import { ModalContext } from "@/lib/ModalProvider";
import React, { useContext } from "react";

export default function NewUser({ onSave, onCancel }) {
  const { modal, setModal } = useContext(ModalContext);
  return (
    <div id="modal" className={`fixed inset-0 bg-black/50 flex items-center justify-center ${!modal.open && "hidden"} z-9999`}>
      <div className="bg-white rounded-lg p-6 w-96">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-medium">Create New Super Admin</h2>
          <button id="closeModalBtn" className="text-gray-500 hover:text-gray-700">
            &times;
          </button>
        </div>
        <form className="space-y-4">
          <Input
            labelText="Name"
            type="text"
            placeholder="Enter Name"
            onChangeValue={(value) => {
              console.log("value ", value);
            }}
          ></Input>
          <Input
            labelText="Email"
            type="email"
            placeholder="Enter Email"
            onChangeValue={(value) => {
              console.log("value ", value);
            }}
          ></Input>
          <Input
            labelText="Password"
            type="password"
            placeholder="Enter Password"
            onChangeValue={(value) => {
              console.log("value ", value);
            }}
          ></Input>
          <DropDownList label="Status" options={["Active", "Inactive"]}></DropDownList>

          <div className="flex justify-end space-x-2">
            <Button
              onClicked={() => {
                setModal({ ...modal, open: false });
                onCancel && onCancel();
              }}
              classList="button_gen_dark"
              id="cancelBtn"
              text={"Cancel"}
            ></Button>
            <Button
              onClicked={() => {
                setModal({ ...modal, open: false });
                onSave && onSave();
              }}
              classList="button_gen"
              id="createBtn"
              icon={<i className="far fa-plus"></i>}
              text={"Create"}
            ></Button>
          </div>
        </form>
      </div>
    </div>
  );
}
