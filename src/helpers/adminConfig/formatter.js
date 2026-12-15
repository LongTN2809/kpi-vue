export const formatFunctions = {
  formatRole(role) {
    let strRole = "";
    switch (role) {
      case "1":
        strRole = "Admin";
        break;
      default:
        strRole = "Nhân viên";
        break;
    }

    return strRole;
  },
  formatPosition(position) {
    let strPos = "";
    switch (position) {
      case "de":
        strPos = "Duty Engineer";
        break;
      case "te":
        strPos = "Technician";
        break;
      default:
        strPos = "Carpenter";
        break;
    }

    return strPos;
  },
};
