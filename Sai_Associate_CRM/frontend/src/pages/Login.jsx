
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { loginUser } from "../services/authService";
import styles from "./Login.module.css";

function Login() {
    const navigate = useNavigate();

    // Restore remembered username
    const [username, setUsername] = useState(
        localStorage.getItem("rememberedUsername") || ""
    );

    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const [rememberMe, setRememberMe] = useState(
        Boolean(localStorage.getItem("rememberedUsername"))
    );

    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleRememberMe = (checked) => {
        setRememberMe(checked);

        if (!checked) {
            localStorage.removeItem("rememberedUsername");
        } else if (username.trim()) {
            localStorage.setItem("rememberedUsername", username.trim());
        }
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setMessage("");
        setLoading(true);

        try {
            const data = await loginUser(username, password);

            if (data.success && data.access && data.refresh) {

                // Clear previous login tokens
                localStorage.removeItem("accessToken");
                localStorage.removeItem("refreshToken");
                localStorage.removeItem("employee");

                sessionStorage.removeItem("accessToken");
                sessionStorage.removeItem("refreshToken");
                sessionStorage.removeItem("employee");

                // Remember username only
                if (rememberMe) {
                    localStorage.setItem(
                        "rememberedUsername",
                        username.trim()
                    );
                } else {
                    localStorage.removeItem("rememberedUsername");
                }

                // Store tokens according to Remember Me
                const storage = rememberMe
                    ? localStorage
                    : sessionStorage;

                storage.setItem("accessToken", data.access);
                storage.setItem("refreshToken", data.refresh);
                storage.setItem(
                    "employee",
                    JSON.stringify(data.employee)
                );

                navigate("/home", { replace: true });

            } else {
                setMessage(data.message || "Login failed.");
            }

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to connect to the server."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className={styles.container}>
            <div className={styles.decorCircleOne}></div>
            <div className={styles.decorCircleTwo}></div>

            <section className={styles.loginLayout}>

                {/* BRANDING SECTION */}
                <div className={styles.brandSection}>
                    <div className={styles.logo}>
                        <span>SA</span>
                    </div>

                    <p className={styles.eyebrow}>
                        BUSINESS MANAGEMENT PLATFORM
                    </p>

                    <h1>
                        Sai Associate
                        <span>CRM</span>
                    </h1>

                    <p className={styles.brandDescription}>
                        Manage relationships. Build connections.
                        Grow your business with confidence.
                    </p>

                    <div className={styles.brandLine}></div>

                    <p className={styles.brandFooter}>
                        SMARTER WORK. STRONGER RELATIONSHIPS.
                    </p>
                </div>

                {/* LOGIN SECTION */}
                <div className={styles.loginBox}>

                    <div className={styles.loginHeader}>
                        <span className={styles.welcomeTag}>
                            EMPLOYEE PORTAL
                        </span>

                        <h2>Welcome back!</h2>

                        <p>
                            Sign in to continue to your workspace.
                        </p>
                    </div>

                    <form onSubmit={handleLogin}>

                        <label htmlFor="username">
                            Username
                        </label>

                        <div className={styles.inputWrapper}>
                            <span className={styles.inputIcon}>♙</span>

                            <input
                                id="username"
                                type="text"
                                placeholder="Enter your username"
                                value={username}
                                onChange={(e) => {
                                    const value = e.target.value;
                                    setUsername(value);

                                    if (rememberMe) {
                                        localStorage.setItem(
                                            "rememberedUsername",
                                            value
                                        );
                                    }
                                }}
                                autoComplete="username"
                                required
                            />
                        </div>

                        <label htmlFor="password">
                            Password
                        </label>

                        <div className={styles.inputWrapper}>
                            <span className={styles.inputIcon}>♙</span>

                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) =>
                                    setPassword(e.target.value)
                                }
                                autoComplete="current-password"
                                required
                            />

                            <button
                                type="button"
                                className={styles.showPassword}
                                onClick={() =>
                                    setShowPassword(!showPassword)
                                }
                            >
                                {showPassword ? "Hide" : "Show"}
                            </button>
                        </div>

                        <div className={styles.options}>
                            <label className={styles.remember}>
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) =>
                                        handleRememberMe(e.target.checked)
                                    }
                                />
                                Remember me
                            </label>
                        </div>

                        <button
                            type="submit"
                            className={styles.loginButton}
                            disabled={loading}
                        >
                            {loading ? "Signing in..." : "Sign In"}
                            {!loading && <span> →</span>}
                        </button>

                        {message && (
                            <p
                                className={
                                    message.startsWith("Welcome")
                                        ? styles.successMessage
                                        : styles.errorMessage
                                }
                                role="status"
                            >
                                {message}
                            </p>
                        )}

                    </form>

                    <div className={styles.registerBlock}>
                        <span>New to Sai Associate CRM?</span>
                        <Link to="/register" className={styles.registerButton}>Register as Super Admin</Link>
                    </div>

                    <div className={styles.loginFooter}>
                        <span>SECURE EMPLOYEE ACCESS</span>
                        <span>© Sai Associate</span>
                    </div>

                </div>
            </section>
        </main>
    );
}

export default Login;
