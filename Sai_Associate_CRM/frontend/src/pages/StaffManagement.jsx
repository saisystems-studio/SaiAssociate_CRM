
import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { PermissionGrid, StaffDirectory } from "./StaffAccess";
import { errorText, permissionPayload } from "../services/requestHelpers";
import { api } from "./../services/authService";
import "./StaffManagement.css";

function StaffManagement() {
    const access = useOutletContext();
    return access.is_super_admin ? <StaffWizard /> : <StaffDirectory canManage={false} />;
}

function StaffWizard() {
    const [currentStep, setCurrentStep] = useState(1);

    const [profilePhoto, setProfilePhoto] = useState(null);
    const [documents, setDocuments] = useState([]);
    const [isActive, setIsActive] = useState(true);

    const [roles, setRoles] = useState([]);
    const [menus, setMenus] = useState([]);
    const [credentials, setCredentials] = useState(null);

    const [roleMode, setRoleMode] = useState("existing");
    const [newRole, setNewRole] = useState({
        role_name: "",
        description: ""
    });

    const [staffData, setStaffData] = useState({
        full_name: "",
        phone_number: "",
        email_address: "",
        designation: "",
        hire_date: "",
        role_id: ""
    });

    const [loginData, setLoginData] = useState({
        username: "",
        password: ""
    });

    const [permissions, setPermissions] = useState({});

    const [loadingRoles, setLoadingRoles] = useState(true);
    const [loadingMenus, setLoadingMenus] = useState(false);
    const [creatingRole, setCreatingRole] = useState(false);
    const [saving, setSaving] = useState(false);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    // =====================================
    // MESSAGE HANDLING
    // =====================================

    const showMessage = (text) => {
        setMessage(text);
        setError("");

        window.setTimeout(() => {
            setMessage("");
        }, 30000);
    };

    const showError = (text) => {
        setError(text);
        setMessage("");
    };

    const getErrorMessage = (err) => {
        const data = err.response?.data;

        if (data?.message) return data.message;

        if (data?.errors) {
            return Object.entries(data.errors)
                .map(([field, value]) =>
                    `${field}: ${Array.isArray(value) ? value.join(", ") : value}`
                )
                .join(" | ");
        }

        return errorText(err);
    };

    // =====================================
    // FETCH ROLES
    // =====================================

    useEffect(() => {
        const controller = new AbortController();
        api.get("/roles/", { signal: controller.signal }).then(({ data }) => {
            setRoles(data.roles || []);
        }).catch((error) => {
            if (!controller.signal.aborted) setError(errorText(error));
        }).finally(() => {
            if (!controller.signal.aborted) setLoadingRoles(false);
        });
        return () => controller.abort();
    }, []);

    // FETCH MENUS
    // =====================================

    const fetchMenus = async () => {
        try {
            setLoadingMenus(true);

            const response = await api.get("/menus/");

            const menuList = response.data.menus || [];

            setMenus(menuList);

            return menuList;

        } catch (err) {
            showError(getErrorMessage(err));
            return [];
        } finally {
            setLoadingMenus(false);
        }
    };

    // =====================================
    // STAFF FORM CHANGE
    // =====================================

    const handleChange = (e) => {
        const { name, value } = e.target;

        setStaffData((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const handleLoginChange = (e) => {
        const { name, value } = e.target;

        setLoginData((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    // =====================================
    // PROFILE PHOTO
    // =====================================

    const handlePhotoChange = (e) => {
        const file = e.target.files[0];

        if (!file) return;

        if (file.size > 2 * 1024 * 1024) {
            showError("Photo size must not exceed 2 MB.");
            e.target.value = "";
            return;
        }

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            showError("Please select a JPG, PNG or WEBP image.");
            e.target.value = "";
            return;
        }

        if (profilePhoto?.preview) {
            URL.revokeObjectURL(profilePhoto.preview);
        }

        setProfilePhoto({
            file,
            preview: URL.createObjectURL(file)
        });

        setError("");
    };

    // =====================================
    // DOCUMENT UPLOAD
    // =====================================

    const handleDocumentsChange = (e) => {
        const selectedFiles = Array.from(e.target.files);

        const validFiles = selectedFiles.filter((file) => {
            if (file.size > 10 * 1024 * 1024) {
                showError(`${file.name} exceeds the 10 MB limit.`);
                return false;
            }

            return true;
        });

        setDocuments((previous) => [
            ...previous,
            ...validFiles
        ]);

        e.target.value = "";
    };

    const removeDocument = (index) => {
        setDocuments((previous) =>
            previous.filter((_, i) => i !== index)
        );
    };

    // =====================================
    // CREATE NEW ROLE
    // =====================================

    const handleCreateRole = async () => {
        if (!newRole.role_name.trim()) {
            showError("Please enter a role name.");
            return;
        }

        try {
            setCreatingRole(true);
            setError("");

            const response = await api.post("/roles/", {
                role_name: newRole.role_name.trim(),
                description: newRole.description.trim(),
                is_active: true
            });

            const createdRole = response.data.role;

            setRoles((previous) => [
                ...previous,
                createdRole
            ]);

            setStaffData((previous) => ({
                ...previous,
                role_id: String(createdRole.role_id)
            }));

            setNewRole({
                role_name: "",
                description: ""
            });

            setRoleMode("existing");

            showMessage("Role created successfully.");

        } catch (err) {
            showError(getErrorMessage(err));
        } finally {
            setCreatingRole(false);
        }
    };

    // =====================================
    // CHANGE ROLE
    // =====================================

    const handleRoleModeChange = (mode) => {
        setRoleMode(mode);

        setStaffData((previous) => ({
            ...previous,
            role_id: ""
        }));

        setPermissions({});
        setError("");
    };

    // =====================================
    // STEP 1 VALIDATION
    // =====================================

    const handleContinueStep1 = () => {
        if (
            !staffData.full_name.trim() ||
            !staffData.phone_number.trim() ||
            !staffData.email_address.trim() ||
            !staffData.hire_date ||
            !staffData.role_id
        ) {
            showError("Please fill in all required staff details and select a role.");
            return;
        }

        setError("");
        setCurrentStep(2);
    };

    // =====================================
    // STEP 2 VALIDATION
    // =====================================

    const handleContinueStep2 = () => {
        if (loginData.password && loginData.password.length < 8) {
            showError("Password must contain at least 8 characters.");
            return;
        }

        setError("");
        setCurrentStep(3);

        loadPermissionStep();
    };

    // =====================================
    // LOAD PERMISSION STEP
    // =====================================

    const loadPermissionStep = fetchMenus;

    const handleContinueStep3 = () => {
        setError("");
        setCurrentStep(4);
    };

    // =====================================
    // CREATE STAFF
    // =====================================

    const handleCreateStaff = async () => {
        try {
            setSaving(true);
            setError("");

            // CREATE STAFF AND LOGIN
            const staffPayload = {
                username: loginData.username.trim(),
                password: loginData.password,
                role_id: Number(staffData.role_id),
                full_name: staffData.full_name.trim(),
                phone_number: staffData.phone_number.trim(),
                email_address: staffData.email_address.trim(),
                designation: staffData.designation.trim(),
                hire_date: staffData.hire_date,
                is_active: isActive,
            };

            const formData = new FormData();
            Object.entries(staffPayload).forEach(([key, value]) => formData.append(key, value));
            formData.append("permissions", JSON.stringify(permissionPayload(permissions)));
            if (profilePhoto) formData.append("profile_photo", profilePhoto.file);
            documents.forEach((file) => formData.append("documents", file));
            const { data } = await api.post("/staff/", formData);
            setCredentials(data.credentials);
            setIsActive(true);

            showMessage("Staff member created successfully.");
            
            setCurrentStep(1);

            setStaffData({
                full_name: "",
                phone_number: "",
                email_address: "",
                designation: "",
                hire_date: "",
                role_id: ""
            });

            setLoginData({
                username: "",
                password: ""
            });

            setPermissions({});
            if (profilePhoto?.preview) URL.revokeObjectURL(profilePhoto.preview);
            setProfilePhoto(null);
            setDocuments([]);
            setRoleMode("existing");
            setIsActive(true);

        } catch (err) {
            showError(getErrorMessage(err));
        } finally {
            setSaving(false);
        }
    };

    // =====================================
    // BACK BUTTON
    // =====================================

    const handleBack = () => {
        setError("");
        setCurrentStep((previous) => Math.max(1, previous - 1));
    };

    // =====================================
    // MENU HIERARCHY
    // =====================================

    const steps = [
        ["Staff Details", "Personal & employment info"],
        ["Login Details", "Account credentials"],
        ["Menu Permissions", "System access rights"],
        ["Review & Create", "Confirm and save"]
    ];

    return (
        <div className="staff-page task-page">
            <h1>Staff Management</h1>
            <Link to="/masters/menu-permissions">Manage existing staff permissions</Link>
            {credentials && <section className="task-card task-page" aria-live="polite">
                <h2>New staff credentials</h2>
                <p>Username <code>{credentials.username}</code></p>
                <p>Password <code>{credentials.password}</code></p>
                <div><button type="button" onClick={() => setCredentials(null)}>Hide credentials</button></div>
            </section>}

            {/* TOP MESSAGES */}

            {message && (
                <div className="staff-message success">
                    {message}
                </div>
            )}

            {error && (
                <div className="staff-message error">
                    {error}
                </div>
            )}

            {/* PAGE HEADING */}

            {/* <div className="staff-page-heading">

                <div>
                    <h1>Add Staff Member</h1>
                    <p>
                        Create a new staff account and configure system access permissions
                    </p>
                </div>

                <div className="staff-active">

                    <label className="staff-switch">
                        <input
                            type="checkbox"
                            checked={isActive}
                            onChange={(e) => setIsActive(e.target.checked)}
                        />
                        <span className="staff-slider"></span>
                    </label>

                    <div>
                        <strong>Active</strong>
                        <small>Staff can access the system</small>
                    </div>

                </div> */}

            {/* </div> */}

            {/* PROGRESS STEPS */}

            <div className="staff-steps">

                {steps.map((step, index) => (
                    <div className="staff-step" key={index}>

                        <div
                            className={`staff-step-number ${
                                currentStep === index + 1 ? "active" : ""
                            } ${
                                currentStep > index + 1 ? "completed" : ""
                            }`}
                        >
                            {currentStep > index + 1 ? "✓" : index + 1}
                        </div>

                        <div className="staff-step-info">
                            <strong>{step[0]}</strong>
                            <small>{step[1]}</small>
                        </div>

                    </div>
                ))}

            </div>

            {/* =================================
                STEP 1: STAFF DETAILS
            ================================= */}

            {currentStep === 1 && (
                <>

                    {/* PERSONAL DETAILS */}

                    <div className="staff-section">

                        <div className="staff-section-header">
                            <div className="staff-section-icon">👤</div>

                            <div>
                                <h3>Personal Details</h3>
                                <p>Basic information about the staff member</p>
                            </div>
                        </div>

                        <div className="staff-section-body">

                            <div className="staff-upload-area">

                                <div className="staff-photo-upload">

                                    <div className="staff-photo-preview">

                                        {profilePhoto ? (
                                            <img
                                                src={profilePhoto.preview}
                                                alt="Staff profile"
                                            />
                                        ) : (
                                            <span>👤</span>
                                        )}

                                    </div>

                                    <div className="staff-upload-info">

                                        <label className="staff-upload-button">
                                            + Upload Photo

                                            <input
                                                type="file"
                                                accept=".jpg,.jpeg,.png,.webp"
                                                onChange={handlePhotoChange}
                                                hidden
                                            />
                                        </label>

                                        <small>
                                            JPG, PNG or WEBP • Max 2 MB
                                        </small>

                                    </div>

                                </div>

                                <div className="staff-document-upload">

                                    <div>
                                        <strong>Staff documents</strong>

                                        <small>
                                            PDF, Office, text or image files
                                            <br />
                                            Max 10 MB each
                                        </small>
                                    </div>

                                    <label className="staff-document-button">
                                        + Attach documents

                                        <input
                                            type="file"
                                            multiple
                                            accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.jpg,.jpeg,.png"
                                            onChange={handleDocumentsChange}
                                            hidden
                                        />
                                    </label>

                                </div>

                            </div>

                            {documents.length > 0 && (
                                <div className="staff-selected-documents">

                                    {documents.map((file, index) => (
                                        <div
                                            className="staff-document-item"
                                            key={`${file.name}-${index}`}
                                        >
                                            <span>📄 {file.name}</span>

                                            <button
                                                type="button"
                                                onClick={() => removeDocument(index)}
                                            >
                                                ×
                                            </button>
                                        </div>
                                    ))}

                                </div>
                            )}

                            <div className="staff-form-grid">

                                <div className="staff-field">
                                    <label>
                                        Full Name <span>*</span>
                                    </label>

                                    <input
                                        type="text"
                                        name="full_name"
                                        placeholder="Enter full name"
                                        value={staffData.full_name}
                                        onChange={handleChange}
                                    />
                                </div>

                                <div className="staff-field">
                                    <label>
                                        Phone Number <span>*</span>
                                    </label>

                                    <input
                                        type="tel"
                                        name="phone_number"
                                        placeholder="Enter phone number"
                                        value={staffData.phone_number}
                                        onChange={handleChange}
                                    />
                                </div>

                                <div className="staff-field">
                                    <label>
                                        Email Address <span>*</span>
                                    </label>

                                    <input
                                        type="email"
                                        name="email_address"
                                        placeholder="name@company.com"
                                        value={staffData.email_address}
                                        onChange={handleChange}
                                    />
                                </div>

                                <div className="staff-field">
                                    <label>Designation</label>

                                    <input
                                        type="text"
                                        name="designation"
                                        placeholder="Enter designation"
                                        value={staffData.designation}
                                        onChange={handleChange}
                                    />
                                </div>

                            </div>

                        </div>
                    </div>

                    {/* EMPLOYEE DETAILS */}

                    <div className="staff-section">

                        <div className="staff-section-header">
                            <div className="staff-section-icon">💼</div>

                            <div>
                                <h3>Employee Details</h3>
                                <p>Staff role and employment information</p>
                            </div>
                        </div>

                        <div className="staff-section-body">

                            <div className="staff-form-grid">

                                <div className="staff-field">
                                    <label>
                                        Hire Date <span>*</span>
                                    </label>

                                    <input
                                        type="date"
                                        name="hire_date"
                                        value={staffData.hire_date}
                                        onChange={handleChange}
                                    />
                                </div>

                                {/* ROLE MANAGEMENT */}

                                <div className="staff-field">

                                    <label>
                                        Staff Role <span>*</span>
                                    </label>

                                    <div className="staff-role-options">

                                        <button
                                            type="button"
                                            className={
                                                roleMode === "existing"
                                                    ? "staff-role-option selected"
                                                    : "staff-role-option"
                                            }
                                            onClick={() =>
                                                handleRoleModeChange("existing")
                                            }
                                        >
                                            ↻ Use Existing Role
                                        </button>

                                        <button
                                            type="button"
                                            className={
                                                roleMode === "new"
                                                    ? "staff-role-option selected"
                                                    : "staff-role-option"
                                            }
                                            onClick={() =>
                                                handleRoleModeChange("new")
                                            }
                                        >
                                            ＋ Create New Role
                                        </button>

                                    </div>

                                    {roleMode === "existing" ? (

                                        <div className="staff-role-panel">

                                            <select
                                                name="role_id"
                                                value={staffData.role_id}
                                                onChange={handleChange}
                                            >
                                                <option value="">
                                                    {loadingRoles
                                                        ? "Loading roles..."
                                                        : "Select an existing role"}
                                                </option>

                                                {roles
                                                    .filter((role) => role.is_active)
                                                    .map((role) => (
                                                        <option
                                                            key={role.role_id}
                                                            value={role.role_id}
                                                        >
                                                            {role.role_name}
                                                        </option>
                                                    ))}
                                            </select>

                                            {roles.length === 0 && !loadingRoles && (
                                                <small className="staff-role-hint">
                                                    No roles available. Create a new role.
                                                </small>
                                            )}

                                            {staffData.role_id && (
                                                <div className="staff-role-selected">
                                                    ✓ Existing role selected.
                                                    Individual permissions can be set in Step 3.
                                                </div>
                                            )}

                                        </div>

                                    ) : (

                                        <div className="staff-role-panel staff-new-role-panel">

                                            <div className="staff-field">
                                                <label>
                                                    New Role Name <span>*</span>
                                                </label>

                                                <input
                                                    type="text"
                                                    placeholder="e.g. Sales Manager"
                                                    value={newRole.role_name}
                                                    onChange={(e) =>
                                                        setNewRole((previous) => ({
                                                            ...previous,
                                                            role_name: e.target.value
                                                        }))
                                                    }
                                                />
                                            </div>

                                            <div className="staff-field">
                                                <label>Role Description</label>

                                                <input
                                                    type="text"
                                                    placeholder="Enter role description"
                                                    value={newRole.description}
                                                    onChange={(e) =>
                                                        setNewRole((previous) => ({
                                                            ...previous,
                                                            description: e.target.value
                                                        }))
                                                    }
                                                />
                                            </div>

                                            <button
                                                type="button"
                                                className="staff-create-role-btn"
                                                onClick={handleCreateRole}
                                                disabled={creatingRole}
                                            >
                                                {creatingRole
                                                    ? "Creating..."
                                                    : "+ Create Role"}
                                            </button>

                                        </div>

                                    )}

                                </div>

                            </div>

                        </div>
                    </div>

                    <div className="staff-actions">

                        <button
                            type="button"
                            className="staff-continue-btn"
                            onClick={handleContinueStep1}
                        >
                            Continue →
                        </button>

                    </div>

                </>
            )}

            {/* =================================
                STEP 2: LOGIN DETAILS
            ================================= */}

            {currentStep === 2 && (

                <div className="staff-section">

                    <div className="staff-section-header">
                        <div className="staff-section-icon">🔐</div>

                        <div>
                            <h3>Login Details</h3>
                            <p>Configure the staff account credentials</p>
                        </div>
                    </div>

                    <div className="staff-section-body">

                        <div className="staff-form-grid">

                            <div className="staff-field">
                                <label>
                                    Username <span>*</span>
                                </label>

                                <input
                                    type="text"
                                    name="username"
                                    placeholder="Leave blank to generate"
                                    value={loginData.username}
                                    onChange={handleLoginChange}
                                    autoComplete="off"
                                />
                            </div>

                            <div className="staff-field">
                                <label>
                                    Password <span>*</span>
                                </label>

                                <input
                                    type="password"
                                    name="password"
                                    placeholder="Leave blank to generate"
                                    value={loginData.password}
                                    onChange={handleLoginChange}
                                    autoComplete="new-password"
                                />
                            </div>

                        </div>

                        <p className="staff-placeholder-text">
                            The username and password will be used by the staff member
                            to log in to the CRM.
                        </p>

                    </div>

                    <div className="staff-actions staff-step-actions">

                        <button
                            type="button"
                            className="staff-back-btn"
                            onClick={handleBack}
                        >
                            ← Back
                        </button>

                        <button
                            type="button"
                            className="staff-continue-btn"
                            onClick={handleContinueStep2}
                        >
                            Continue →
                        </button>

                    </div>

                </div>
            )}

            {/* =================================
                STEP 3: MENU PERMISSIONS
            ================================= */}

            {currentStep === 3 && (

                <div className="staff-section">

                    <div className="staff-section-header">
                        <div className="staff-section-icon">🔑</div>

                        <div>
                            <h3>Menu Permissions</h3>
                            <p>
                                Configure page access for this staff member
                            </p>
                        </div>
                    </div>

                    <div className="staff-section-body">

                        {loadingMenus ? <p>Loading menus…</p> :
                            <PermissionGrid menus={menus} values={permissions} onChange={setPermissions} />}
                    </div>

                    <div className="staff-actions staff-step-actions">

                        <button
                            type="button"
                            className="staff-back-btn"
                            onClick={handleBack}
                        >
                            ← Back
                        </button>

                        <button
                            type="button"
                            className="staff-continue-btn"
                            onClick={handleContinueStep3}
                            disabled={loadingMenus || menus.length === 0}
                        >
                            Continue →
                        </button>

                    </div>

                </div>
            )}

            {/* =================================
                STEP 4: REVIEW & CREATE
            ================================= */}

            {currentStep === 4 && (

                <div className="staff-section">

                    <div className="staff-section-header">
                        <div className="staff-section-icon">✓</div>

                        <div>
                            <h3>Review & Create</h3>
                            <p>Review the staff details before saving</p>
                        </div>
                    </div>

                    <div className="staff-section-body">

                        <div className="staff-review-grid">

                            <div>
                                <small>Full Name</small>
                                <strong>{staffData.full_name}</strong>
                            </div>

                            <div>
                                <small>Phone Number</small>
                                <strong>{staffData.phone_number}</strong>
                            </div>

                            <div>
                                <small>Email Address</small>
                                <strong>{staffData.email_address}</strong>
                            </div>

                            <div>
                                <small>Designation</small>
                                <strong>{staffData.designation || "Not provided"}</strong>
                            </div>

                            <div>
                                <small>Hire Date</small>
                                <strong>{staffData.hire_date}</strong>
                            </div>

                            <div>
                                <small>Role</small>
                                <strong>
                                    {
                                        roles.find(
                                            (role) =>
                                                Number(role.role_id) ===
                                                Number(staffData.role_id)
                                        )?.role_name || "Not selected"
                                    }
                                </strong>
                            </div>

                            <div>
                                <small>Username</small>
                                <strong>{loginData.username || "Generated on save"}</strong>
                            </div>

                            <div>
                                <small>Profile Photo</small>
                                <strong>
                                    {profilePhoto ? "Selected locally" : "Not uploaded"}
                                </strong>
                            </div>

                            <div>
                                <small>Documents</small>
                                <strong>{documents.length} selected locally</strong>
                            </div>

                        </div>

                    </div>

                    <div className="staff-actions staff-step-actions">

                        <button
                            type="button"
                            className="staff-back-btn"
                            onClick={handleBack}
                            disabled={saving}
                        >
                            ← Back
                        </button>

                        <button
                            type="button"
                            className="staff-continue-btn"
                            onClick={handleCreateStaff}
                            disabled={saving}
                        >
                            {saving ? "Creating..." : "Create Staff"}
                        </button>

                    </div>

                </div>
            )}

        </div>
    );
}

export default StaffManagement;
