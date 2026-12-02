import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../services/authService";
import "./Tasks.css";

const statuses = {
    pending: "Pending",
    partial: "Partially complete",
    complete: "Fully complete",
};

const indiaTime = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
});

function formatTime(value) {
    return value ? `${indiaTime.format(new Date(value))} IST` : "—";
}

function taskError(error) {
    const data = error.response?.data;
    if (typeof data?.detail === "string") return data.detail;
    if (data && typeof data === "object") return Object.values(data).flat().join(" ");
    return "Could not reach the task service. Please try again.";
}

function AssignmentForm({ options, onAssigned, task, onCancel }) {
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const fields = [
        { name: "customer", label: "Company / customer", rows: options.customers, id: "id", text: "customer_name" },
        { name: "service", label: "Service type", rows: options.services, id: "id", text: "service_name" },
        { name: "staff", label: "Assign to", rows: options.staff, id: "staff_id", text: "full_name" },
    ];

    async function assign(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        setSaving(true);
        setError("");
        try {
            const payload = {
                ...values,
                scheduled_at: `${values.scheduled_at}:00+05:30`,
            };
            const response = task ? await api.put(`/tasks/${task.id}/`, payload) : await api.post("/tasks/", payload);
            onAssigned(response.data);
            form.reset();
        } catch (error) {
            setError(taskError(error));
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="task-card">
            <h2>{task ? "Edit assignment" : "Assign a task"}</h2>
            <form className="task-form" onSubmit={assign}>
                {fields.map(({ name, label, rows, id, text }) => (
                    <label key={name}>{label}
                        <select name={name} defaultValue={task?.assignment?.[name] ?? ""} required>
                            <option value="">{rows.length ? "Select…" : "No records available"}</option>
                            {rows.map((row) => (
                                <option key={row[id]} value={row[id]}>{row[text]}</option>
                            ))}
                        </select>
                    </label>
                ))}
                <label>Scheduled date and time (IST)
                    <input name="scheduled_at" type="datetime-local" defaultValue={task?.scheduled_at.slice(0, 16)} required />
                </label>
                {error && <p role="alert">{error}</p>}
                <div className="form-actions">
                    <button disabled={saving || fields.some(({ rows }) => !rows.length)}>
                        {saving ? "Saving…" : task ? "Save assignment" : "Assign task"}
                    </button>
                    {onCancel && <button type="button" className="secondary" onClick={onCancel}>Cancel</button>}
                </div>
            </form>
        </section>
    );
}


function UpdateModal({ task, onClose, onSaved }) {
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const onKey = (event) => event.key === "Escape" && onClose();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    async function save(event) {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        setSaving(true);
        setError("");
        try {
            const { data } = await api.post(`/tasks/${task.id}/`, values);
            onSaved({ ...task, status: data.status, completed_at: data.completed_at, latest_note: data.updates?.[0]?.notes || "" });
        } catch (error) {
            setError(taskError(error));
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className="modal" role="dialog" aria-modal="true" aria-labelledby="update-title" onSubmit={save}>
                <div className="modal-head">
                    <h2 id="update-title">Update task status</h2>
                    <button type="button" className="modal-close" onClick={onClose} aria-label="Close">×</button>
                </div>
                <dl className="modal-summary">
                    <div><dt>Company</dt><dd>{task.company_name}</dd></div>
                    <div><dt>Service</dt><dd>{task.service_name}</dd></div>
                </dl>
                <label>Comments
                    <textarea name="notes" rows={4} maxLength={4000} placeholder="Describe the work done…" autoFocus />
                </label>
                <fieldset>
                    <legend>Status</legend>
                    <label><input type="radio" name="status" value="partial" required /> Partially complete</label>
                    <label><input type="radio" name="status" value="complete" required /> Fully complete</label>
                </fieldset>
                {error && <p role="alert">{error}</p>}
                <div className="form-actions modal-actions">
                    <button type="button" className="secondary" onClick={onClose}>Cancel</button>
                    <button disabled={saving}>{saving ? "Saving…" : "Save"}</button>
                </div>
            </form>
        </div>
    );
}

export function TaskList() {
    const [data, setData] = useState(null);
    const [options, setOptions] = useState(null);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [updating, setUpdating] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        const config = { signal: controller.signal };
        async function load() {
            try {
                const { data } = await api.get("/tasks/", config);
                setData(data);
                if (data.can_assign) {
                    const response = await api.get("/tasks/options/", config);
                    setOptions(response.data);
                }
            } catch (error) {
                if (!controller.signal.aborted) setError(taskError(error));
            }
        }
        load();
        const timer = setInterval(() => {
            api.get("/tasks/", config).then(({ data }) => setData(data)).catch(() => {});
        }, 15000);
        return () => { controller.abort(); clearInterval(timer); };
    }, []);

    function addTask(task) {
        setData((current) => ({
            ...current,
            tasks: [...current.tasks, task].sort((a, b) =>
                new Date(a.scheduled_at) - new Date(b.scheduled_at) || a.id - b.id),
        }));
        setMessage(`Assigned ${task.service_name} for ${task.company_name} to ${task.staff_name}.`);
    }

    return (
        <div className="task-page">
            <div className="page-head">
                <h1>{data && !data.can_assign ? "My tasks" : "Tasks"}</h1>
                <p>{data && !data.can_assign ? "Work assigned to you. Open a task to update its progress." : "Assign work to staff and follow their progress."}</p>
            </div>
            {error && <p role="alert">{error}</p>}
            {!data && !error && <p role="status">Loading tasks…</p>}
            {options && <AssignmentForm options={options} onAssigned={addTask} />}
            {message && <p role="status">{message}</p>}
            {updating && <UpdateModal task={updating} onClose={() => setUpdating(null)} onSaved={(task) => {
                setData((current) => ({ ...current, tasks: current.tasks.map((row) => row.id === task.id ? task : row) }));
                setMessage(`Status saved for ${task.company_name}.`);
                setUpdating(null);
            }} />}
            {data && (
                <section className="task-card">
                    <h2>{data.can_assign ? "Assigned tasks" : "Your schedule"}</h2>
                    {data.tasks.length ? (
                        <div className="task-table-wrap">
                            <table>
                                <thead><tr>
                                    <th scope="col">Company</th>
                                    <th scope="col">Service</th>
                                    {data.can_assign && <th scope="col">Staff</th>}
                                    <th scope="col">Scheduled</th>
                                    <th scope="col">Status</th>
                                    <th scope="col">Completed</th>
                                    <th scope="col">Latest note</th>
                                    <th scope="col">Action</th>
                                </tr></thead>
                                <tbody>{data.tasks.map((task) => (
                                    <tr key={task.id}>
                                        <td><Link to={`/tasks/${task.id}`} aria-label={`Open ${task.service_name} for ${task.company_name}, ${formatTime(task.scheduled_at)}`}>{task.company_name}</Link></td>
                                        <td>{task.service_name}</td>
                                        {data.can_assign && <td>{task.staff_name}</td>}
                                        <td>{formatTime(task.scheduled_at)}</td>
                                        <td><span className={`badge ${task.status}`}>{statuses[task.status]}</span></td>
                                        <td>{formatTime(task.completed_at)}</td>
                                        <td className="note">{task.latest_note || "—"}</td>
                                        <td className="row-actions">
                                            {!data.can_assign && task.status !== "complete" &&
                                                <button type="button" className="sm" onClick={() => setUpdating(task)}>Update status</button>}
                                            <Link to={`/tasks/${task.id}`} className="button-link secondary">View</Link>
                                        </td>
                                    </tr>
                                ))}</tbody>
                            </table>
                        </div>
                    ) : <p className="empty">No tasks assigned yet.</p>}
                </section>
            )}
        </div>
    );
}

export function TaskDetail() {
    const { id } = useParams();
    return <TaskDetailContent key={id} id={id} />;
}

function TaskDetailContent({ id }) {
    const navigate = useNavigate();
    const [task, setTask] = useState(null);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [options, setOptions] = useState(null);
    const url = `/tasks/${id}/`;

    useEffect(() => {
        const controller = new AbortController();
        api.get(url, { signal: controller.signal })
            .then(({ data }) => setTask(data))
            .catch((error) => {
                if (!controller.signal.aborted) setError(taskError(error));
            });
        return () => controller.abort();
    }, [url]);

    async function save(event) {
        event.preventDefault();
        const form = event.currentTarget;
        setSaving(true);
        setError("");
        setMessage("");
        try {
            const { data } = await api.post(url, Object.fromEntries(new FormData(form)));
            setTask(data);
            setMessage("Progress saved.");
            form.reset();
        } catch (error) {
            setError(taskError(error));
        } finally {
            setSaving(false);
        }
    }

    async function edit() {
        try {
            setError("");
            const { data } = await api.get("/tasks/options/");
            setOptions(data);
        } catch (error) { setError(taskError(error)); }
    }

    async function remove() {
        if (!window.confirm("Delete this task and its progress history?")) return;
        try {
            await api.delete(url);
            navigate("/tasks");
        } catch (error) { setError(taskError(error)); }
    }

    return (
        <div className="task-page">
            <Link to="/tasks" className="back">← Back to tasks</Link>
            {error && <p role="alert">{error}</p>}
            {!task && !error && <p role="status">Loading task…</p>}
            {task && <>
                <h1>{task.company_name}</h1>
                {task.can_manage && <div className="form-actions">
                    {task.status === "pending" && <button className="secondary" onClick={edit}>Edit assignment</button>}
                    <button className="danger" onClick={remove}>Delete task</button>
                </div>}
                {options && <AssignmentForm options={options} task={task} onCancel={() => setOptions(null)}
                    onAssigned={(updated) => { setTask(updated); setOptions(null); setMessage("Assignment updated."); }} />}
                <section className="task-card">
                    <h2>Task details</h2>
                    <dl className="task-details">
                        <div><dt>Service type</dt><dd>{task.service_name}</dd></div>
                        <div><dt>Assigned to</dt><dd>{task.staff_name}</dd></div>
                        <div><dt>Scheduled</dt><dd>{formatTime(task.scheduled_at)}</dd></div>
                        <div><dt>Status</dt><dd><span className={`badge ${task.status}`}>{statuses[task.status]}</span></dd></div>
                        <div><dt>Completed</dt><dd>{formatTime(task.completed_at)}</dd></div>
                    </dl>
                </section>
                {task.can_update && task.status !== "complete" && (
                    <section className="task-card">
                        <h2>Update progress</h2>
                        <form className="task-progress" onSubmit={save}>
                            <label>Work notes
                                <textarea name="notes" rows={3} maxLength={4000} placeholder="Describe the work done…" />
                            </label>
                            <fieldset>
                                <legend>Status</legend>
                                <label><input type="radio" name="status" value="partial" required /> Partially complete</label>
                                <label><input type="radio" name="status" value="complete" required /> Fully complete</label>
                            </fieldset>
                            <button disabled={saving}>{saving ? "Saving…" : "Save progress"}</button>
                        </form>
                    </section>
                )}
                {message && <p role="status">{message}</p>}
                <section className="task-card">
                    <h2>Progress history</h2>
                    {task.updates.length ? (
                        <ul className="task-history">{task.updates.map((update) => (
                            <li key={update.id}>
                                <span className={`badge ${update.status}`}>{statuses[update.status]}</span> <time dateTime={update.saved_at}>{formatTime(update.saved_at)}</time>
                                {update.notes && <p>{update.notes}</p>}
                            </li>
                        ))}</ul>
                    ) : <p className="empty">No progress updates yet.</p>}
                </section>
            </>}
        </div>
    );
}
