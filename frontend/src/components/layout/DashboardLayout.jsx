
import { useCallback, useEffect, useState } from "react";
import { useNavigate, Outlet, Navigate } from "react-router-dom";

import Sidebar from "./Sidebar";
import Header from "./Header";
import IdleTimeout from "./IdleTimeout";
import { getAccessToken, getMenus, logoutUser } from "../../services/authService";

import "./DashboardLayout.css";

function DashboardLayout() {
    const navigate = useNavigate();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [access, setAccess] = useState(null);
    const [menuError, setMenuError] = useState("");
    const token = getAccessToken();

    useEffect(() => {
        if (!token) return;
        let active = true;
        async function load() {
            try {
                const data = await getMenus();
                if (active) {
                    setAccess(data);
                    setMenuError("");
                }
            } catch (error) {
                if (!active) return;
                if (error.response?.status === 401) navigate("/", { replace: true });
                else setMenuError("Could not load your CRM permissions.");
            }
        }
        load();
        const interval = setInterval(load, 15000);
        window.addEventListener("focus", load);
        return () => {
            active = false;
            clearInterval(interval);
            window.removeEventListener("focus", load);
        };
    }, [navigate, token]);

    const handleLogout = useCallback(async () => {
        try {
            await logoutUser();
        } catch (error) {
            console.error("Logout error:", error);
        } finally {
            localStorage.removeItem("accessToken");
            localStorage.removeItem("refreshToken");
            localStorage.removeItem("employee");

            sessionStorage.removeItem("accessToken");
            sessionStorage.removeItem("refreshToken");
            sessionStorage.removeItem("employee");

            setMobileMenuOpen(false);
            navigate("/", { replace: true });
        }
    }, [navigate]);

    const closeMobileMenu = () => {
        setMobileMenuOpen(false);
    };

    if (!token) return <Navigate to="/" replace />;

    return (
        <div className="dashboard-layout">

            <IdleTimeout onLogout={handleLogout} />

            {/* MOBILE TOP BAR */}
            <div className="mobile-topbar">

                <button
                    type="button"
                    className="mobile-menu-button"
                    onClick={() => setMobileMenuOpen(true)}
                    aria-label="Open navigation menu"
                    aria-expanded={mobileMenuOpen}
                >
                    <span></span>
                    <span></span>
                    <span></span>
                </button>

                <div className="mobile-brand">
                    <strong>SAI ASSOCIATE</strong>
                    <span>CRM</span>
                </div>

            </div>

            {/* MOBILE DRAWER OVERLAY */}
            {mobileMenuOpen && (
                <button
                    type="button"
                    className="mobile-sidebar-overlay"
                    onClick={closeMobileMenu}
                    aria-label="Close navigation menu"
                />
            )}

            {/* SIDEBAR */}
            <Sidebar
                onLogout={handleLogout}
                mobileMenuOpen={mobileMenuOpen}
                onClose={closeMobileMenu}
                menus={access?.menus}
            />

            {/* MAIN CONTENT */}
            <div className="dashboard-main">

                <Header onLogout={handleLogout} />

                <main className="dashboard-content">
                    {menuError ? <p role="alert">{menuError}</p> : access
                        ? <Outlet context={access} />
                        : <p role="status">Loading your CRM access…</p>}
                </main>

            </div>

        </div>
    );
}

export default DashboardLayout;
