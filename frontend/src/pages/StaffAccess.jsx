import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api } from "../services/authService";
import { download, errorText, permissionPayload } from "../services/requestHelpers";
import "./Tasks.css";

const actions = [
    ["can_read", "View"], ["can_create", "Create"], ["can_update", "Update"], ["can_delete", "Delete"],
];

export function PermissionGrid({ menus, values, onChange, readOnly = false }) {
    const byId = new Map(menus.map((row) => [row.id, row]));
    return <div className="task-table-wrap"><table>
        <thead><tr><th>Page</th>{actions.map(([key, label]) => <th key={key}>{label}</th>)}</tr></thead>
        <tbody>{menus.filter((menu) => menu.route_path).map((menu) => (
            <tr key={menu.id}>
                <th scope="row">
                    {byId.get(menu.parent_id)?.menu_name && <>{byId.get(menu.parent_id).menu_name} / </>}
                    {menu.menu_name}
                </th>
                {actions.map(([key, label]) => {
                    const selected = values[menu.id] || {};
                    const adminOnly = !menu.staff_actions?.includes(key);
                    return <td key={key}><input type="checkbox" checked={Boolean(selected[key])}
                        aria-label={`${menu.menu_name} ${label}`}
                        disabled={readOnly || adminOnly || (key !== "can_read" && !selected.can_read)}
                        onChange={(event) => {
                            const checked = event.target.checked;
                            const value = key === "can_read" && !checked ? {} : { ...selected, [key]: checked };
                            onChange((current) => ({ ...current, [menu.id]: value }));
                        }} /></td>;
                })}
            </tr>
        ))}</tbody>
    </table></div>;
}

export function MenuPermissions() {
    const access = useOutletContext();
    const [staff, setStaff] = useState([]);
    const [selected, setSelected] = useState("");
    const [error, setError] = useState("");
    useEffect(() => {
        let active = true;
        api.get("/staff-permissions/").then(({ data }) => {
            if (active) setStaff(data.staff);
        }).catch((error) => { if (active) setError(errorText(error)); });
        return () => { active = false; };
    }, []);
    return <div className="task-page">
        <div className="page-head"><h1>Menu Permissions</h1><p>Choose which pages each staff member can open.</p></div>
        {error && <p role="alert">{error}</p>}
        <section className="task-card task-progress">
            <label>Staff member
                <select value={selected} onChange={(event) => setSelected(event.target.value)}>
                    <option value="">Select staff</option>
                    {staff.map((row) => <option key={row.staff_id} value={row.staff_id}>{row.full_name}</option>)}
                </select>
            </label>
        </section>
        {selected && <PermissionEditor key={selected} staffId={selected} access={access} />}
    </div>;
}

function PermissionEditor({ staffId, access }) {
    const [values, setValues] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);
    const path = `/staff/${staffId}/permissions/`;
    useEffect(() => {
        let active = true;
        api.get(path).then(({ data }) => {
            if (active) setValues(Object.fromEntries(data.permissions.map(({ menu_id, ...row }) => [menu_id, row])));
        }).catch((error) => { if (active) setError(errorText(error)); });
        return () => { active = false; };
    }, [path]);
    async function save(event) {
        event.preventDefault();
        setError("");
        setMessage("");
        setSaving(true);
        try {
            await api.put(path, { permissions: permissionPayload(values) });
            setMessage("Permissions saved.");
        } catch (error) {
            setError(errorText(error));
        } finally {
            setSaving(false);
        }
    }
    return <form className="task-card task-page" onSubmit={save}>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {values && <>
            <PermissionGrid menus={access.menus} values={values} onChange={setValues}
                readOnly={saving || !access.is_super_admin} />
            {access.is_super_admin && <div className="form-actions"><button disabled={saving}>Save permissions</button></div>}
        </>}
    </form>;
}

export function StaffDirectory({ revision = 0, canManage }) {
    const [rows, setRows] = useState([]);
    const [selected, setSelected] = useState(null);
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);
    useEffect(() => {
        let active = true;
        api.get("/staff/").then(({ data }) => {
            if (active) setRows(data.staff);
        }).catch((error) => { if (active) setError(errorText(error)); });
        return () => { active = false; };
    }, [revision, refresh]);

    async function remove(row) {
        if (!window.confirm(`Delete the staff account for ${row.full_name}?`)) return;
        try {
            await api.delete(`/staff/${row.staff_id}/`);
            setRefresh((current) => current + 1);
            setSelected(null);
        } catch (error) {
            setError(errorText(error));
        }
    }

    return <section className="task-card">
        <h2>{canManage ? "Staff directory" : "My staff profile"}</h2>
        {error && <p role="alert">{error}</p>}
        {!rows.length && <p className="empty">No staff records available.</p>}
        {rows.map((row) => <details key={row.staff_id}>
            <summary><strong>{row.full_name}</strong> <span className="muted">{row.login_username}</span></summary>
            <p>{row.email_address} · {row.phone_number}</p>
            <p>{row.designation} · {row.is_active ? "Active" : "Inactive"}</p>
            {row.files.map((file) => <div key={file.id} className="form-actions">
                <button type="button" className="secondary sm" onClick={async () => {
                    try { await download(`/staff-files/${file.id}/`, file.name); }
                    catch (error) { setError(errorText(error)); }
                }}>{file.kind === "photo" ? "Profile photo" : file.name}</button>
                {canManage && <button type="button" className="danger sm" onClick={async () => {
                    if (!window.confirm(`Remove ${file.name}?`)) return;
                    try {
                        await api.delete(`/staff-files/${file.id}/`);
                        setRefresh((current) => current + 1);
                    } catch (error) { setError(errorText(error)); }
                }}>Remove file</button>}
            </div>)}
            {canManage && <div className="form-actions">
                <button type="button" className="secondary sm" onClick={() => setSelected(row)}>Edit</button>
                <button type="button" className="danger sm" onClick={() => remove(row)}>Delete</button>
            </div>}
        </details>)}
        {selected && <StaffEdit key={selected.staff_id} staff={selected} onDone={() => {
            setSelected(null);
            setRefresh((current) => current + 1);
        }} />}
    </section>;
}

function StaffEdit({ staff, onDone }) {
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    async function save(event) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const password = data.get("password");
        if (!password) data.delete("password");
        data.set("is_active", String(data.has("is_active")));
        for (const field of ["profile_photo", "documents"]) {
            if (!data.get(field)?.size) data.delete(field);
        }
        setSaving(true);
        setError("");
        try {
            await api.put(`/staff/${staff.staff_id}/`, data);
            onDone();
        } catch (error) {
            setError(errorText(error));
        } finally {
            setSaving(false);
        }
    }
    return <form className="task-form" onSubmit={save}>
        <h2>Edit {staff.full_name}</h2>
        {error && <p role="alert">{error}</p>}
        {[
            ["full_name", "Full name", "text"], ["phone_number", "Phone", "tel"],
            ["email_address", "Email", "email"], ["designation", "Designation", "text"],
            ["hire_date", "Hire date", "date"], ["login_username", "Username", "text"],
        ].map(([name, label, type]) => <label key={name}>{label}
            <input name={name === "login_username" ? "username" : name} type={type}
                defaultValue={staff[name] || ""} required={name !== "designation"} />
        </label>)}
        <label>New password (optional)<input name="password" type="password" minLength={8} /></label>
        <label>Replace profile photo<input name="profile_photo" type="file" accept="image/png,image/jpeg,image/webp" /></label>
        <label>Add documents<input name="documents" type="file" multiple /></label>
        <label className="check"><input name="is_active" type="checkbox" defaultChecked={staff.is_active} /> Active login</label>
        <div className="form-actions"><button disabled={saving}>Save staff</button><button type="button" className="secondary" onClick={onDone}>Cancel</button></div>
    </form>;
}
