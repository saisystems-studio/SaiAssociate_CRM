
import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import "./Sidebar.css";

function Sidebar({ onLogout, mobileMenuOpen, onClose, menus = [] }) {
    const location = useLocation();

    const [openMenus, setOpenMenus] = useState({});

    // 2. BUILD PARENT-CHILD MENU HIERARCHY
    const buildMenuTree = (menuList) => {
        const menuMap = new Map();

        // Create a menu object for every database record
        menuList.forEach((menu) => {
            menuMap.set(Number(menu.id), {
                ...menu,
                children: []
            });
        });

        const rootMenus = [];

        // Connect each menu to its parent using parent_id
        menuList.forEach((menu) => {
            const currentMenu = menuMap.get(Number(menu.id));

            if (
                menu.parent_id === null ||
                menu.parent_id === undefined
            ) {
                rootMenus.push(currentMenu);
            } else {
                const parentMenu = menuMap.get(Number(menu.parent_id));

                if (parentMenu) {
                    parentMenu.children.push(currentMenu);
                } else {
                    // If the parent record is missing, show the menu at root
                    rootMenus.push(currentMenu);
                }
            }
        });

        // Sort menus according to display_order
        const sortMenus = (items) => {
            items.sort(
                (a, b) =>
                    Number(a.display_order) - Number(b.display_order) ||
                    Number(a.id) - Number(b.id)
            );

            items.forEach((item) => sortMenus(item.children));
        };

        sortMenus(rootMenus);

        return rootMenus;
    };

    const menuTree = buildMenuTree(menus);

    // 3. CHECK WHETHER A MENU OR ITS CHILDREN MATCH THE CURRENT PAGE
    const containsCurrentRoute = (menu) => {
        if (
            menu.route_path &&
            location.pathname === menu.route_path
        ) {
            return true;
        }

        return menu.children.some(containsCurrentRoute);
    };

    // 5. CLOSE MOBILE SIDEBAR AFTER NAVIGATION
    const handleNavigation = () => {
        if (onClose) {
            onClose();
        }
    };

    // 6. OPEN OR CLOSE MENU
    const handleMenuClick = (menuId, isOpen) => {
        setOpenMenus((previous) => ({
            ...previous,
            [menuId]: !isOpen
        }));
    };

    // 7. DISPLAY UNLIMITED MENU LEVELS
    const renderMenu = (menu, level = 0) => {
        const hasChildren = menu.children.length > 0;
        const isOpen = openMenus[menu.id] ?? containsCurrentRoute(menu);

        const isActive =
            menu.route_path &&
            location.pathname === menu.route_path;

        const isParentActive = containsCurrentRoute(menu);

        return (
            <div
                key={menu.id}
                className={
                    level === 0
                        ? "masters-menu"
                        : "masters-submenu"
                }
            >
                {hasChildren ? (
                    <>
                        <button
                            type="button"
                            className={`sidebar-link ${
                                level === 0
                                    ? "masters-button"
                                    : "submenu-link"
                            } ${
                                isOpen ? "menu-open" : ""
                            } ${
                                isParentActive ? "active" : ""
                            }`}
                            onClick={() => handleMenuClick(menu.id, isOpen)}
                            aria-expanded={isOpen}
                        >
                            <span className="nav-label">
                                {menu.menu_name}
                            </span>

                            <span className="menu-arrow">
                                {isOpen ? "⌄" : "›"}
                            </span>
                        </button>

                        {isOpen && (
                            <div className="masters-submenu">
                                {menu.children.map((child) =>
                                    renderMenu(child, level + 1)
                                )}
                            </div>
                        )}
                    </>
                ) : menu.route_path ? (
                    <NavLink
                        to={menu.route_path}
                        onClick={handleNavigation}
                        className={() =>
                            `${
                                level === 0
                                    ? "sidebar-link"
                                    : "submenu-link"
                            } ${
                                isActive ? "active" : ""
                            }`
                        }
                    >
                        <span className="nav-label">
                            {menu.menu_name}
                        </span>
                    </NavLink>
                ) : (
                    <span
                        className={
                            level === 0
                                ? "sidebar-link"
                                : "submenu-link"
                        }
                    >
                        {menu.menu_name}
                    </span>
                )}
            </div>
        );
    };

    // 8. SIDEBAR UI
    return (
        <aside
            className={`sidebar ${
                mobileMenuOpen ? "sidebar-mobile-open" : ""
            }`}
        >
            {/* MOBILE DRAWER HEADER */}
            <div className="sidebar-mobile-header">
                <span>MENU</span>

                <button
                    type="button"
                    className="sidebar-close-button"
                    onClick={onClose}
                    aria-label="Close menu"
                >
                    &times;
                </button>
            </div>

            {/* CRM BRAND */}
            <div className="sidebar-brand">
                <h2 className="sidebar-title">
                    SAI ASSOCIATE
                    <span>CRM</span>
                </h2>
            </div>

            {/* DYNAMIC NAVIGATION */}
            <nav className="sidebar-nav">
                {menuTree.map((menu) => renderMenu(menu))}
            </nav>

            {/* LOGOUT */}
            <button
                type="button"
                className="sidebar-logout"
                onClick={onLogout}
            >
                Logout
            </button>
        </aside>
    );
}

export default Sidebar;
