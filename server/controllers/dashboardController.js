import { buildDashboardForUser } from "../services/dashboardService.js";

export const getDashboard = async (req, res) => {
  const dashboard = await buildDashboardForUser(req.user._id);

  res.status(200).json({
    success: true,
    data: dashboard,
  });
};
