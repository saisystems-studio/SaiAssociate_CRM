
// import { useEffect, useState } from "react";

// import {
//     getGroups,
//     saveGroup,
//     updateGroup,
//     deleteGroup
// } from "../services/groupService";

// import "./GroupMaster.css";

// function GroupMaster() {
//     const [groupName, setGroupName] = useState("");
//     const [groups, setGroups] = useState([]);
//     const [editingId, setEditingId] = useState(null);
//     const [loading, setLoading] = useState(false);
//     const [deleting, setDeleting] = useState(false);
//     const [message, setMessage] = useState("");
//     const [currentPage, setCurrentPage] = useState(1);

//     const [showDeletePopup, setShowDeletePopup] = useState(false);
//     const [deleteGroupId, setDeleteGroupId] = useState(null);

//     const recordsPerPage = 5;

//     // Fetch groups from SQL Server
//     const fetchGroups = async () => {
//         try {
//             setLoading(true);
//             const data = await getGroups();
//             setGroups(data.groups || []);
//         } catch (error) {
//             setMessage(
//                 error.response?.data?.detail ||
//                 "Unable to fetch groups."
//             );
//         } finally {
//             setLoading(false);
//         }
//     };

//     // Load groups when page opens
//     useEffect(() => {
//         fetchGroups();
//     }, []);

//     // Save or update group
//     const handleSubmit = async (e) => {
//         e.preventDefault();
//         setMessage("");

//         const trimmedName = groupName.trim();

//         if (!trimmedName) {
//             setMessage("Please enter a group name.");
//             return;
//         }

//         try {
//             if (editingId !== null) {
//                 await updateGroup(editingId, trimmedName);
//                 setMessage("Group updated successfully.");
//             } else {
//                 await saveGroup(trimmedName);
//                 setMessage("Group saved successfully.");
//             }

//             setGroupName("");
//             setEditingId(null);
//             setCurrentPage(1);

//             await fetchGroups();

//         } catch (error) {
//             const errors = error.response?.data?.errors;

//             setMessage(
//                 errors?.group_name?.[0] ||
//                 error.response?.data?.message ||
//                 "Unable to save group."
//             );
//         }
//     };

//     // Edit group
//     const handleEdit = (group) => {
//         setGroupName(group.group_name);
//         setEditingId(group.id);
//         setMessage("");

//         window.scrollTo({
//             top: 0,
//             behavior: "smooth"
//         });
//     };

//     // Cancel form
//     const handleCancel = () => {
//         setGroupName("");
//         setEditingId(null);
//         setMessage("");
//     };

//     // Open delete confirmation
//     const handleDelete = (id) => {
//         setDeleteGroupId(id);
//         setShowDeletePopup(true);
//     };

//     // Confirm deletion
//     const confirmDelete = async () => {
//         if (deleteGroupId === null) return;

//         try {
//             setDeleting(true);

//             await deleteGroup(deleteGroupId);

//             setMessage("Group deleted successfully.");

//             if (editingId === deleteGroupId) {
//                 setGroupName("");
//                 setEditingId(null);
//             }

//             setShowDeletePopup(false);
//             setDeleteGroupId(null);

//             await fetchGroups();

//         } catch (error) {
//             setMessage(
//                 error.response?.data?.message ||
//                 "Unable to delete group."
//             );

//             setShowDeletePopup(false);
//             setDeleteGroupId(null);

//         } finally {
//             setDeleting(false);
//         }
//     };

//     // Cancel deletion
//     const cancelDelete = () => {
//         if (deleting) return;

//         setShowDeletePopup(false);
//         setDeleteGroupId(null);
//     };

//     // Pagination
//     const totalPages = Math.max(
//         1,
//         Math.ceil(groups.length / recordsPerPage)
//     );

//     const startIndex = (currentPage - 1) * recordsPerPage;

//     const currentGroups = groups.slice(
//         startIndex,
//         startIndex + recordsPerPage
//     );

//     // Adjust page after deletion
//     useEffect(() => {
//         if (currentPage > totalPages) {
//             setCurrentPage(totalPages);
//         }
//     }, [currentPage, totalPages]);

//     return (
//         <div className="group-master-page">

//             {/* Page Heading */}
//             <div className="group-page-heading">
//                 <h1>Group Master</h1>
//                 <p>Create and manage your groups.</p>
//             </div>

//             {/* Group Entry Form */}
//             <section className="group-form-card">

//                 <h3>
//                     {editingId !== null ? "Edit Group" : "Add New Group"}
//                 </h3>

//                 <form onSubmit={handleSubmit} className="group-form">

//                     <div className="group-input-area">
//                         <label htmlFor="groupName">
//                             Group Name
//                         </label>

//                         <input
//                             id="groupName"
//                             type="text"
//                             placeholder="Enter group name"
//                             value={groupName}
//                             onChange={(e) => setGroupName(e.target.value)}
//                             maxLength={100}
//                             required
//                             disabled={loading}
//                         />
//                     </div>

//                     <div className="group-form-actions">

//                         <button
//                             type="submit"
//                             className="group-save-btn"
//                             disabled={loading}
//                         >
//                             {editingId !== null ? "Update" : "Save"}
//                         </button>

//                         <button
//                             type="button"
//                             className="group-cancel-btn"
//                             onClick={handleCancel}
//                         >
//                             Cancel
//                         </button>

//                     </div>

//                 </form>
//             </section>

//             {/* Messages */}
//             {message && (
//                 <p className="group-message" role="status">
//                     {message}
//                 </p>
//             )}

//             {/* Group Table */}
//             <section className="group-table-card">

//                 <div className="group-table-heading">
//                     <h3>Group Details</h3>
//                     <span>Total Groups: {groups.length}</span>
//                 </div>

//                 <div className="group-table-scroll">

//                     <table className="group-table">

//                         <thead>
//                             <tr>
//                                 <th>S.No</th>
//                                 <th>Group Name</th>
//                                 <th>Actions</th>
//                             </tr>
//                         </thead>

//                         <tbody>

//                             {loading ? (
//                                 <tr>
//                                     <td colSpan="3">Loading groups...</td>
//                                 </tr>
//                             ) : currentGroups.length === 0 ? (
//                                 <tr>
//                                     <td colSpan="3">No groups found.</td>
//                                 </tr>
//                             ) : (
//                                 currentGroups.map((group, index) => (
//                                     <tr key={group.id}>

//                                         <td>
//                                             {startIndex + index + 1}
//                                         </td>

//                                         <td>{group.group_name}</td>

//                                         <td>
//                                             <div className="group-action-buttons">

//                                                 <button
//                                                     type="button"
//                                                     className="group-edit-btn"
//                                                     onClick={() => handleEdit(group)}
//                                                 >
//                                                     Edit
//                                                 </button>

//                                                 <button
//                                                     type="button"
//                                                     className="group-delete-btn"
//                                                     onClick={() => handleDelete(group.id)}
//                                                 >
//                                                     Delete
//                                                 </button>

//                                             </div>
//                                         </td>

//                                     </tr>
//                                 ))
//                             )}

//                         </tbody>
//                     </table>
//                 </div>

//                 {/* Pagination */}
//                 <div className="group-pagination">

//                     <span>
//                         Showing{" "}
//                         {groups.length === 0 ? 0 : startIndex + 1}
//                         {" - "}
//                         {Math.min(
//                             startIndex + recordsPerPage,
//                             groups.length
//                         )}
//                         {" of "}
//                         {groups.length}
//                     </span>

//                     <div className="pagination-buttons">

//                         <button
//                             type="button"
//                             disabled={currentPage === 1}
//                             onClick={() => setCurrentPage(currentPage - 1)}
//                         >
//                             Previous
//                         </button>

//                         <span>
//                             Page {currentPage} of {totalPages}
//                         </span>

//                         <button
//                             type="button"
//                             disabled={currentPage >= totalPages}
//                             onClick={() => setCurrentPage(currentPage + 1)}
//                         >
//                             Next
//                         </button>

//                     </div>
//                 </div>

//             </section>

//             {/* Themed Delete Popup */}
//             {showDeletePopup && (

//                 <div className="delete-popup-overlay">

//                     <div
//                         className="delete-popup"
//                         role="dialog"
//                         aria-modal="true"
//                         aria-labelledby="delete-popup-title"
//                     >

//                         <div className="delete-popup-icon">
//                             !
//                         </div>

//                         <h2 id="delete-popup-title">
//                             Delete Group?
//                         </h2>

//                         <p>
//                             Are you sure you want to delete this group?
//                             This action cannot be undone.
//                         </p>

//                         <div className="delete-popup-actions">

//                             <button
//                                 type="button"
//                                 className="delete-confirm-btn"
//                                 onClick={confirmDelete}
//                                 disabled={deleting}
//                             >
//                                 {deleting ? "Deleting..." : "Yes, Delete"}
//                             </button>

//                             <button
//                                 type="button"
//                                 className="delete-cancel-btn"
//                                 onClick={cancelDelete}
//                                 disabled={deleting}
//                             >
//                                 Cancel
//                             </button>

//                         </div>
//                     </div>
//                 </div>
//             )}

//         </div>
//     );
// }

// export default GroupMaster;



import { useEffect, useState } from "react";

import {
    getGroups,
    saveGroup,
    updateGroup,
    deleteGroup
} from "../services/groupService";

import "./GroupMaster.css";

function GroupMaster() {
    const [groupName, setGroupName] = useState("");
    const [parent, setParent] = useState("");
    const [groups, setGroups] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [message, setMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);

    const [showDeletePopup, setShowDeletePopup] = useState(false);
    const [deleteGroupId, setDeleteGroupId] = useState(null);

    // SHOW ONLY 10 RECORDS PER PAGE
    const recordsPerPage = 10;

    // FETCH GROUPS
    const fetchGroups = async () => {
        try {
            setLoading(true);

            const data = await getGroups();

            setGroups(data.groups || []);

        } catch (error) {
            setMessage(
                error.response?.data?.detail ||
                "Unable to fetch groups."
            );
        } finally {
            setLoading(false);
        }
    };

    // LOAD GROUPS WHEN PAGE OPENS
    useEffect(() => {
        fetchGroups();
    }, []);

    // SAVE OR UPDATE GROUP
    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        const trimmedName = groupName.trim();

        if (!trimmedName) {
            setMessage("Please enter a group name.");
            return;
        }

        try {
            setLoading(true);

            if (editingId !== null) {
                await updateGroup(editingId, trimmedName, parent);
                setMessage("Group updated successfully.");
            } else {
                await saveGroup(trimmedName, parent);
                setMessage("Group saved successfully.");
            }

            setGroupName("");
            setParent("");
            setEditingId(null);
            setCurrentPage(1);

            await fetchGroups();

        } catch (error) {
            const errors = error.response?.data?.errors;

            setMessage(
                errors?.group_name?.[0] ||
                error.response?.data?.message ||
                "Unable to save group."
            );
        }
    };

    // EDIT GROUP
    const handleEdit = (group) => {
        setGroupName(group.group_name);
        setParent(group.parent ?? "");
        setEditingId(group.id);
        setMessage("");

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    // CANCEL FORM
    const handleCancel = () => {
        setGroupName("");
            setParent("");
        setEditingId(null);
        setMessage("");
    };

    // OPEN DELETE POPUP
    const handleDelete = (id) => {
        setDeleteGroupId(id);
        setShowDeletePopup(true);
    };

    // CONFIRM DELETE
    const confirmDelete = async () => {
        if (deleteGroupId === null) return;

        try {
            setDeleting(true);

            await deleteGroup(deleteGroupId);

            setMessage("Group deleted successfully.");

            if (editingId === deleteGroupId) {
                setGroupName("");
            setParent("");
                setEditingId(null);
            }

            setShowDeletePopup(false);
            setDeleteGroupId(null);

            await fetchGroups();

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to delete group."
            );

            setShowDeletePopup(false);
            setDeleteGroupId(null);

        } finally {
            setDeleting(false);
        }
    };

    // CANCEL DELETE
    const cancelDelete = () => {
        if (deleting) return;

        setShowDeletePopup(false);
        setDeleteGroupId(null);
    };

    // PAGINATION
    const totalPages = Math.max(
        1,
        Math.ceil(groups.length / recordsPerPage)
    );

    const startIndex = (currentPage - 1) * recordsPerPage;

    const currentGroups = groups.slice(
        startIndex,
        startIndex + recordsPerPage
    );

    // ADJUST PAGE AFTER DELETION
    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    return (
        <div className="group-master-page">

            {/* PAGE HEADING */}
            <div className="group-page-heading">
                <h1>Group Master</h1>
                <p>Create and manage your groups.</p>
            </div>

            {/* GROUP ENTRY FORM */}
            <section className="group-form-card">

                <h3>
                    {editingId !== null
                        ? "Edit Group"
                        : "Add New Group"}
                </h3>

                <form
                    onSubmit={handleSubmit}
                    className="group-form"
                >

                    <div className="group-input-area">

                        <label htmlFor="groupName">
                            Group Name
                        </label>

                        <input
                            id="groupName"
                            type="text"
                            placeholder="Enter group name"
                            value={groupName}
                            onChange={(e) =>
                                setGroupName(e.target.value)
                            }
                            maxLength={100}
                            required
                            disabled={loading}
                        />

                    </div>
                    <div className="group-input-area">
                        <label htmlFor="groupParent">Parent group</label>
                        <select id="groupParent" value={parent} disabled={loading}
                            onChange={(event) => setParent(event.target.value)}>
                            <option value="">None (top-level group)</option>
                            {groups.filter((group) => group.id !== editingId).map((group) => (
                                <option key={group.id} value={group.id}>{group.group_name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="group-form-actions">

                        <button
                            type="submit"
                            className="group-save-btn"
                            disabled={loading}
                        >
                            {loading
                                ? "Saving..."
                                : editingId !== null
                                    ? "Update"
                                    : "Save"}
                        </button>

                        <button
                            type="button"
                            className="group-cancel-btn"
                            onClick={handleCancel}
                        >
                            Cancel
                        </button>

                    </div>

                </form>

            </section>

            {/* MESSAGES */}
            {message && (
                <p className="group-message" role="status">
                    {message}
                </p>
            )}

            {/* GROUP TABLE */}
            <section className="group-table-card">

                <div className="group-table-heading">

                    <h3>Group Details</h3>

                    <span>
                        Total Groups: {groups.length}
                    </span>

                </div>

                <div className="group-table-scroll">

                    <table className="group-table">

                        <thead>
                            <tr>
                                <th>S.No</th>
                                <th>Group Name</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (
                                <tr>
                                    <td colSpan="3">
                                        Loading groups...
                                    </td>
                                </tr>
                            ) : currentGroups.length === 0 ? (
                                <tr>
                                    <td colSpan="3">
                                        No groups found.
                                    </td>
                                </tr>
                            ) : (
                                currentGroups.map((group, index) => (
                                    <tr key={group.id}>

                                        <td>
                                            {startIndex + index + 1}
                                        </td>

                                        <td>
                                            {group.group_name}
                                            {group.parent && (
                                                <small> · {groups.find((row) => row.id === group.parent)?.group_name}</small>
                                            )}
                                        </td>

                                        <td>
                                            
<div className="group-action-buttons">

    {/* Edit Icon */}
    <button
        type="button"
        className="group-icon-btn group-edit-icon"
        onClick={() => handleEdit(group)}
        title="Edit Group"
        aria-label={`Edit ${group.group_name}`}
    >
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
        </svg>
    </button>

    {/* Delete Icon */}
    <button
        type="button"
        className="group-icon-btn group-delete-icon"
        onClick={() => handleDelete(group.id)}
        title="Delete Group"
        aria-label={`Delete ${group.group_name}`}
    >
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="m19 6-1 14H6L5 6" />
            <path d="M10 11v5" />
            <path d="M14 11v5" />
        </svg>
    </button>

</div>

                                        </td>

                                    </tr>
                                ))
                            )}

                        </tbody>

                    </table>

                </div>

                {/* PAGINATION */}
                <div className="group-pagination">

                    <span>
                        Showing{" "}
                        {groups.length === 0 ? 0 : startIndex + 1}
                        {" - "}
                        {Math.min(
                            startIndex + recordsPerPage,
                            groups.length
                        )}
                        {" of "}
                        {groups.length}
                    </span>

                    <div className="pagination-buttons">

                        <button
                            type="button"
                            disabled={currentPage === 1}
                            onClick={() =>
                                setCurrentPage((page) => page - 1)
                            }
                        >
                            Previous
                        </button>

                        <span>
                            Page {currentPage} of {totalPages}
                        </span>

                        <button
                            type="button"
                            disabled={currentPage >= totalPages}
                            onClick={() =>
                                setCurrentPage((page) => page + 1)
                            }
                        >
                            Next
                        </button>

                    </div>

                </div>

            </section>

            {/* DELETE CONFIRMATION POPUP */}
            {showDeletePopup && (

                <div className="delete-popup-overlay">

                    <div
                        className="delete-popup"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-popup-title"
                    >

                        <div className="delete-popup-icon">
                            !
                        </div>

                        <h2 id="delete-popup-title">
                            Delete Group?
                        </h2>

                        <p>
                            Are you sure you want to delete this group?
                            This action cannot be undone.
                        </p>

                        <div className="delete-popup-actions">

                            <button
                                type="button"
                                className="delete-confirm-btn"
                                onClick={confirmDelete}
                                disabled={deleting}
                            >
                                {deleting
                                    ? "Deleting..."
                                    : "Yes, Delete"}
                            </button>

                            <button
                                type="button"
                                className="delete-cancel-btn"
                                onClick={cancelDelete}
                                disabled={deleting}
                            >
                                Cancel
                            </button>

                        </div>

                    </div>

                </div>

            )}

        </div>
    );
}

export default GroupMaster;
