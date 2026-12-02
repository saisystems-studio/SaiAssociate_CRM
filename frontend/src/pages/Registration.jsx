import { useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../services/authService";
import { errorText } from "../services/requestHelpers";
import "./Tasks.css";

export default function Registration() {
    const [error, setError] = useState("");
    const [created, setCreated] = useState(false);
    const [saving, setSaving] = useState(false);

    async function register(event) {
        event.preventDefault();
        const data = Object.fromEntries(new FormData(event.currentTarget));
        if (data.password !== data.confirm_password) {
            setError("Passwords must match.");
            return;
        }
        delete data.confirm_password;
        setSaving(true);
        setError("");
        try {
            await api.post("/register/", data);
            setCreated(true);
        } catch (error) {
            setError(errorText(error));
        } finally {
            setSaving(false);
        }
    }

    return <main className="task-page" style={{ maxWidth: 640, margin: "4rem auto", padding: "0 1rem" }}>
        <h1>Register as Super Admin</h1>
        <section className="task-card">
            {created ? <p role="status">Super Admin account created. <Link to="/">Sign in</Link></p> :
                <form className="task-progress" onSubmit={register}>
                    <label>Full name<input name="employee_name" autoComplete="name" required maxLength={100} /></label>
                    <label>Username<input name="username" autoComplete="username" required maxLength={50} /></label>
                    <label>Password<input name="password" type="password" required autoComplete="new-password" minLength={8} maxLength={128} /></label>
                    <label>Confirm password<input name="confirm_password" type="password" required autoComplete="new-password" /></label>
                    {error && <p role="alert">{error}</p>}
                    <button disabled={saving}>{saving ? "Registering…" : "Register"}</button>
                    <Link to="/">Back to sign in</Link>
                </form>}
        </section>
    </main>;
}
