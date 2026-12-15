import { ref } from "vue";
import { userServices } from "@/services/userServices";

export function useUserManagement() {
  const accountsInfor = ref([]);
  const getAccounts = async () => {
    accountsInfor.value = await userServices.getAllUserProfiles();
  };

  const deleteUser = async (account) => {
    const currentUser = await userServices.getUser();

    const userRole = await userServices.getRoleOfUser(currentUser.id);
    console.log(userRole);
    // Kiem tra quyen xoa tai khoan phai la admin
    if (userRole.role != "1") return;

    console.log("Qua duoc phan kiem role");

    // Xoa auth trong supabase
    await userServices.deleteAuthUser(account.id);

    // Xoa account trong bang users
    await userServices.deleteUserProfile(account.id);
    console.log("Xoa user");
    await getAccounts();
  };

  return {
    accountsInfor,
    getAccounts,
    deleteUser,
  };
}
