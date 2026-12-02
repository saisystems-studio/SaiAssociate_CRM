
import "./Header.css";

function Header({ onLogout }) {
    const employee = JSON.parse(
        localStorage.getItem("employee") ||
        sessionStorage.getItem("employee") ||
        "{}"
    );

    return (
        <header className="crm-header">

            {/* WELCOME SECTION */}
            <div className="header-welcome">
                <h2>
                    Welcome, {employee.employee_name || "Employee"}
                </h2>

                <p>Sai Associate CRM</p>
            </div>

            {/* EMPLOYEE SECTION */}
            <div className="header-right">

                <div className="header-employee">

                    <div className="employee-avatar">
                        {(employee.employee_name || "E")
                            .charAt(0)
                            .toUpperCase()}
                    </div>

                    <span>
                        {employee.employee_name || "Employee"}
                    </span>

                </div>

                <button
                    type="button"
                    className="header-logout"
                    onClick={onLogout}
                >
                    Logout
                </button>

            </div>

        </header>
    );
}

export default Header;
