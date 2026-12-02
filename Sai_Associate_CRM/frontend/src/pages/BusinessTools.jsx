import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api } from "../services/authService";
import { download, errorText } from "../services/requestHelpers";
import "./Tasks.css";

const staffFields = [
    ["party", "Company"], ["staff", "Staff"], ["service", "Service"],
    ["start", "From", "date"], ["end", "To", "date"],
];
const partyFields = [["party", "Company"], ["start", "Invoice from", "date"], ["end", "Invoice to", "date"]];
const billingFields = [["party", "Company"], ["month", "Billing month", "month"]];
const transactionFields = [["party", "Company"], ["start", "From", "date"], ["end", "To", "date"]];

function Filters({ fields, onApply, requireMonth, includeStatus = false, includeOverdue = false, children }) {
    function submit(event) {
        event.preventDefault();
        onApply(Object.fromEntries([...new FormData(event.currentTarget)].filter(([, value]) => value)));
    }
    return <form className="task-form filter-bar" onSubmit={submit}>
        {fields.map(([name, label, type = "text"]) => <label key={name}>{label}
            <input name={name} type={type} required={name === "month" && requireMonth}
                maxLength={type === "text" ? 100 : undefined}
                defaultValue={name === "month" ? new Intl.DateTimeFormat("en-CA", {
                    timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit",
                }).formatToParts().filter(({ type }) => ["year", "month"].includes(type)).map(({ value }) => value).join("-") : undefined} />
        </label>)}
        {includeStatus && <label>Status<select name="status">
            <option value="">All</option>
            <option value="complete">Complete</option>
            <option value="partial">Partially Complete</option>
        </select></label>}
        {includeOverdue && <label className="check"><input name="overdue" type="checkbox" value="true" /> Overdue only</label>}
        <div className="form-actions"><button>Apply</button>{children}</div>
    </form>;
}

const numeric = new Set(["amount", "paid_amount", "pending_amount"]);
function cellClass(key, value) {
    if (numeric.has(key)) return "num";
    if (key === "overdue" && value && value !== "—") return "late";
    if (key === "status") return value === "Complete" ? "ok" : "warn";
    return undefined;
}

function DataTable({ columns, rows, actions, emptyText = "No records match these filters." }) {
    return <div className="task-table-wrap"><table>
        <thead><tr>{columns.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}
            {actions && <th scope="col">Actions</th>}</tr></thead>
        <tbody>{!rows.length && <tr className="empty-row"><td colSpan={columns.length + (actions ? 1 : 0)}>{emptyText}</td></tr>}
        {rows.map((row, index) => <tr key={row.id ?? index}>
            {columns.map(({ key }) => <td key={key} className={cellClass(key, row[key])}>{row[key]}</td>)}
            {actions && <td>{actions(row)}</td>}
        </tr>)}</tbody>
    </table></div>;
}

const columnsOf = (pairs) => pairs.map(([key, label]) => ({ key, label }));
const partyColumns = columnsOf([["invoice_date", "Invoice date"], ["company_name", "Company name"], ["phone", "Phone number"],
    ["amount", "Amount"], ["due_date", "Due date"], ["overdue", "Overdue"]]);
const staffColumns = columnsOf([["staff_name", "Staff name"], ["company_name", "Company name"], ["service_name", "Service"],
    ["scheduled_on", "Scheduled"], ["status", "Status"], ["notes", "Latest note"]]);
const billingColumns = columnsOf([["party_name", "Party name"], ["product_name", "Product name"], ["transaction_date", "Transaction date"],
    ["due_date", "Due date"], ["amount", "Amount"], ["paid_amount", "Paid amount"], ["pending_amount", "Pending amount"]]);
const reportTypes = {
    party: { label: "Party-wise", url: "/reports/party/", fields: partyFields, overdue: true, columns: partyColumns,
        hint: "Parties with Monthly Billing enabled in Customer Master." },
    staff: { label: "Staff-wise", url: "/reports/staff/", fields: staffFields, status: true, columns: staffColumns,
        hint: "Services completed or partly completed by each staff member." },
    billing: { label: "Monthly billing", url: "/reports/monthly-billing/", fields: billingFields, month: true, columns: billingColumns,
        hint: "Monthly-billing transactions for one month." },
};
const totalLabels = { amount: "Amount", paid_amount: "Paid", pending_amount: "Pending", overdue_amount: "Overdue" };

export function Reports() {
    const [type, setType] = useState("party");
    const report = reportTypes[type];
    return <div className="task-page">
        <div className="page-head"><h1>Reports</h1><p>{report.hint}</p></div>
        <div className="tabs" role="tablist">
            {Object.entries(reportTypes).map(([key, item]) => <button key={key} role="tab" aria-selected={key === type}
                className={key === type ? "tab active" : "tab"} onClick={() => setType(key)}>{item.label}</button>)}
        </div>
        <ReportPanel key={type} {...report} />
    </div>;
}

export function StaffReports() {
    return <div className="task-page">
        <div className="page-head"><h1>Staff Reports</h1><p>{reportTypes.staff.hint}</p></div>
        <ReportPanel url="/staff-reports/" fields={staffFields} columns={staffColumns} status />
    </div>;
}

function ReportPanel({ url, fields, columns, month = false, status = false, overdue = false }) {
    const [data, setData] = useState(null);
    const [filters, setFilters] = useState(month ? null : {});
    const [error, setError] = useState("");
    useEffect(() => {
        if (!filters) return;
        const controller = new AbortController();
        api.get(url, { params: filters, signal: controller.signal })
            .then(({ data }) => setData(data))
            .catch((error) => { if (!controller.signal.aborted) setError(errorText(error)); });
        return () => controller.abort();
    }, [filters, url]);

    function apply(values) {
        setError("");
        setData(null);
        setFilters(values);
    }
    async function exportReport() {
        try { await download(url, `${url.split("/").filter(Boolean).at(-1)}.csv`, { ...filters, export: "csv" }); }
        catch (error) { setError(errorText(error)); }
    }
    return <section className="task-card">
        <Filters fields={fields} onApply={apply} requireMonth={month} includeStatus={status} includeOverdue={overdue}>
            <button type="button" className="secondary" onClick={exportReport} disabled={!data}>Download CSV</button>
        </Filters>
        {error && <p role="alert">{error}</p>}
        <DataTable columns={data?.columns ?? columns} rows={data?.rows ?? []}
            emptyText={error ? "The report could not be loaded." : !filters ? "Choose a billing month and press Apply."
                : !data ? "Loading report…" : "No records match these filters."} />
        {data?.totals && <p className="totals">{Object.entries(data.totals).map(([key, value]) =>
            <span key={key}>{totalLabels[key] || key} <strong>{value}</strong></span>)}</p>}
    </section>;
}

const transactionColumns = [
    ["party_name", "Party name"], ["product_name", "Product name"], ["transaction_date", "Transaction date"],
    ["due_date", "Due date"], ["amount", "Amount"], ["paid_amount", "Paid amount"], ["pending_amount", "Pending amount"],
].map(([key, label]) => ({ key, label }));

export function Transactions() {
    const access = useOutletContext();
    const menu = access.menus.find((entry) => entry.route_path === "/transactions");
    const can = (action) => access.is_super_admin || Boolean(menu?.grants?.[action]);
    const canCreate = can("can_create");
    const canUpdate = can("can_update");
    const canDelete = can("can_delete");
    const [filters, setFilters] = useState({});
    const [records, setRecords] = useState(null);
    const [options, setOptions] = useState(null);
    const [editing, setEditing] = useState(null);
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        api.get("/transactions/", { params: filters, signal: controller.signal })
            .then(({ data }) => setRecords(data))
            .catch((error) => { if (!controller.signal.aborted) setError(errorText(error)); });
        return () => controller.abort();
    }, [filters, refresh]);
    useEffect(() => {
        if (!canCreate && !canUpdate) return;
        const controller = new AbortController();
        api.get("/transactions/options/", { signal: controller.signal })
            .then(({ data }) => setOptions(data))
            .catch((error) => { if (!controller.signal.aborted) setError(errorText(error)); });
        return () => controller.abort();
    }, [canCreate, canUpdate]);

    function saved() {
        setEditing(null);
        setRefresh((current) => current + 1);
    }
    async function remove(row) {
        if (!window.confirm(`Delete the transaction for ${row.party_name}?`)) return;
        setError("");
        try {
            await api.delete(`/transactions/${row.id}/`);
            saved();
        } catch (error) { setError(errorText(error)); }
    }
    return <div className="task-page">
        <div className="page-head">
            <div><h1>Transactions</h1><p>Invoices raised against parties.</p></div>
            {canCreate && options && <button onClick={() => setEditing({})}>+ Add transaction</button>}
        </div>
        {error && <p role="alert">{error}</p>}
        {editing && options && <TransactionForm key={editing.id || "new"} row={editing} options={options}
            onSaved={saved} onCancel={() => setEditing(null)} />}
        <section className="task-card">
            <Filters fields={transactionFields} onApply={(values) => { setError(""); setFilters(values); }} />
            {records && <DataTable columns={transactionColumns} rows={records}
                actions={canUpdate || canDelete ? (row) => <>
                    {canUpdate && <button className="secondary sm" onClick={() => setEditing(row)} disabled={!options}>Edit</button>}
                    {canDelete && <button className="danger sm" onClick={() => remove(row)}>Delete</button>}
                </> : undefined} />}
        </section>
    </div>;
}

function TransactionForm({ row, options, onSaved, onCancel }) {
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    async function submit(event) {
        event.preventDefault();
        const values = Object.fromEntries(new FormData(event.currentTarget));
        setSaving(true);
        setError("");
        try {
            if (row.id) await api.put(`/transactions/${row.id}/`, values);
            else await api.post("/transactions/", values);
            onSaved();
        } catch (error) { setError(errorText(error)); }
        finally { setSaving(false); }
    }
    return <section className="task-card">
        <h2>{row.id ? "Edit transaction" : "Add transaction"}</h2>
        <form className="task-form" onSubmit={submit}>
            <label>Party<select name="customer" required defaultValue={row.customer || ""}>
                <option value="">Select party</option>
                {options.customers.map((item) => <option key={item.id} value={item.id}>{item.customer_name}</option>)}
            </select></label>
            <label>Product<select name="product" required defaultValue={row.product || ""}>
                <option value="">Select product</option>
                {options.products.map((item) => <option key={item.id} value={item.id}>{item.product_name}</option>)}
            </select></label>
            <label>Amount<input name="amount" type="number" min="0.01" step="0.01" defaultValue={row.amount} required /></label>
            <label>Paid amount<input name="paid_amount" type="number" min="0" step="0.01" defaultValue={row.paid_amount || "0.00"} required /></label>
            <label>Transaction date<input name="transaction_date" type="date" defaultValue={row.transaction_date} required /></label>
            <label>Due date<input name="due_date" type="date" defaultValue={row.due_date} required /></label>
            {error && <p role="alert">{error}</p>}
            <div className="form-actions"><button disabled={saving}>Save transaction</button><button type="button" className="secondary" onClick={onCancel}>Cancel</button></div>
        </form>
    </section>;
}
