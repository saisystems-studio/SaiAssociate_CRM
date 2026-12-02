import { BrowserRouter, Navigate, Route, Routes, useOutletContext } from "react-router-dom";

import DashboardLayout from "./components/layout/DashboardLayout";
import CustomerMaster from "./pages/CustomerMaster";
import Dashboard from "./pages/Dashboard";
import GroupMaster from "./pages/GroupMaster";
import Login from "./pages/Login";
import ProductMaster from "./pages/ProductMaster";
import ServiceMaster from "./pages/ServiceMaster";
import StaffManagement from "./pages/StaffManagement";
import Registration from "./pages/Registration";
import { MenuPermissions } from "./pages/StaffAccess";
import { Reports, StaffReports, Transactions } from "./pages/BusinessTools";
import { TaskDetail, TaskList } from "./pages/Tasks";
import "./theme.css";

const pages = [
    ["/dashboard", Dashboard],
    ["/masters/groups", GroupMaster],
    ["/masters/products", ProductMaster],
    ["/masters/service", ServiceMaster],
    ["/masters/customer", CustomerMaster],
    ["/masters/staff", StaffManagement],
    ["/masters/menu-permissions", MenuPermissions],
    ["/tasks", TaskList],
    ["/tasks/:id", TaskDetail, "/tasks"],
    ["/staff-reports", StaffReports],
    ["/reports", Reports],
    ["/transactions", Transactions],
];

function PageAccess({ page, children }) {
    const access = useOutletContext();
    if (access.is_super_admin || access.menus.some((menu) => menu.route_path === page)) {
        return children;
    }
    return <p role="alert">You don’t have permission to access this page.</p>;
}

function Home() {
    const access = useOutletContext();
    const firstPage = pages.find(([path]) => access.menus.some((entry) => entry.route_path === path));
    if (firstPage) return <Navigate to={firstPage[0]} replace />;
    return <p>No CRM pages have been granted to this account.</p>;
}

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Login />} />
                <Route path="/register" element={<Registration />} />
                <Route element={<DashboardLayout />}>
                    <Route path="/home" element={<Home />} />
                    {pages.map(([path, Page, permission = path]) => (
                        <Route key={path} path={path} element={<PageAccess page={permission}><Page /></PageAccess>} />
                    ))}
                </Route>
                <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
        </BrowserRouter>
    );
}

export default App;
