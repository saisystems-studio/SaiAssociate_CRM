
import { useEffect, useState } from "react";

import {
    getServices,
    saveService,
    updateService,
    deleteService
} from "../services/serviceService";

import "./ServiceMaster.css";

function ServiceMaster() {
    const [serviceName, setServiceName] = useState("");
    const [services, setServices] = useState([]);
    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [message, setMessage] = useState("");
    const [currentPage, setCurrentPage] = useState(1);

    const [showDeletePopup, setShowDeletePopup] = useState(false);
    const [deleteServiceId, setDeleteServiceId] = useState(null);

    // SHOW 10 RECORDS PER PAGE
    const recordsPerPage = 10;

    // FETCH SERVICES
    const fetchServices = async () => {
        try {
            setLoading(true);

            const data = await getServices();

            setServices(data.services || []);

        } catch (error) {
            setMessage(
                error.response?.data?.detail ||
                "Unable to fetch services."
            );
        } finally {
            setLoading(false);
        }
    };

    // LOAD SERVICES WHEN PAGE OPENS
    useEffect(() => {
        fetchServices();
    }, []);

    // SAVE OR UPDATE SERVICE
    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        const trimmedName = serviceName.trim();

        if (!trimmedName) {
            setMessage("Please enter a service name.");
            return;
        }

        try {
            setLoading(true);

            if (editingId !== null) {
                await updateService(editingId, trimmedName);
                setMessage("Service updated successfully.");
            } else {
                await saveService(trimmedName);
                setMessage("Service saved successfully.");
            }

            setServiceName("");
            setEditingId(null);
            setCurrentPage(1);

            await fetchServices();

        } catch (error) {
            const errors = error.response?.data?.errors;

            setMessage(
                errors?.service_name?.[0] ||
                error.response?.data?.message ||
                "Unable to save service."
            );
        }
    };

    // EDIT SERVICE
    const handleEdit = (service) => {
        setServiceName(service.service_name);
        setEditingId(service.id);
        setMessage("");

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });
    };

    // CANCEL FORM
    const handleCancel = () => {
        setServiceName("");
        setEditingId(null);
        setMessage("");
    };

    // OPEN DELETE POPUP
    const handleDelete = (id) => {
        setDeleteServiceId(id);
        setShowDeletePopup(true);
    };

    // CONFIRM DELETE
    const confirmDelete = async () => {
        if (deleteServiceId === null) return;

        try {
            setDeleting(true);

            await deleteService(deleteServiceId);

            setMessage("Service deleted successfully.");

            if (editingId === deleteServiceId) {
                setServiceName("");
                setEditingId(null);
            }

            setShowDeletePopup(false);
            setDeleteServiceId(null);

            await fetchServices();

        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to delete service."
            );

            setShowDeletePopup(false);
            setDeleteServiceId(null);

        } finally {
            setDeleting(false);
        }
    };

    // CANCEL DELETE
    const cancelDelete = () => {
        if (deleting) return;

        setShowDeletePopup(false);
        setDeleteServiceId(null);
    };

    // PAGINATION
    const totalPages = Math.max(
        1,
        Math.ceil(services.length / recordsPerPage)
    );

    const startIndex = (currentPage - 1) * recordsPerPage;

    const currentServices = services.slice(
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
        <div className="service-master-page">

            {/* PAGE HEADING */}
            <div className="service-page-heading">
                <h1>Service Master</h1>
                <p>Create and manage your services.</p>
            </div>

            {/* SERVICE ENTRY FORM */}
            <section className="service-form-card">

                <h3>
                    {editingId !== null
                        ? "Edit Service"
                        : "Add New Service"}
                </h3>

                <form
                    onSubmit={handleSubmit}
                    className="service-form"
                >

                    <div className="service-input-area">

                        <label htmlFor="serviceName">
                            Service Name
                        </label>

                        <input
                            id="serviceName"
                            type="text"
                            placeholder="Enter service name"
                            value={serviceName}
                            onChange={(e) =>
                                setServiceName(e.target.value)
                            }
                            maxLength={100}
                            required
                            disabled={loading}
                        />

                    </div>

                    <div className="service-form-actions">

                        <button
                            type="submit"
                            className="service-save-btn"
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
                            className="service-cancel-btn"
                            onClick={handleCancel}
                        >
                            Cancel
                        </button>

                    </div>

                </form>

            </section>

            {/* MESSAGES */}
            {message && (
                <p className="service-message" role="status">
                    {message}
                </p>
            )}

            {/* SERVICE TABLE */}
            <section className="service-table-card">

                <div className="service-table-heading">

                    <h3>Service Details</h3>

                    <span>
                        Total Services: {services.length}
                    </span>

                </div>

                <div className="service-table-scroll">

                    <table className="service-table">

                        <thead>
                            <tr>
                                <th>S.No</th>
                                <th>Service Name</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading ? (
                                <tr>
                                    <td colSpan="3">
                                        Loading services...
                                    </td>
                                </tr>
                            ) : currentServices.length === 0 ? (
                                <tr>
                                    <td colSpan="3">
                                        No services found.
                                    </td>
                                </tr>
                            ) : (
                                currentServices.map((service, index) => (
                                    <tr key={service.id}>

                                        <td>
                                            {startIndex + index + 1}
                                        </td>

                                        <td>
                                            {service.service_name}
                                        </td>

                                        <td>
                                            
<div className="service-action-buttons">

    {/* Edit Icon */}
    <button
        type="button"
        className="service-icon-btn service-edit-icon"
        onClick={() => handleEdit(service)}
        title="Edit Service"
        aria-label={`Edit ${service.service_name}`}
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
        className="service-icon-btn service-delete-icon"
        onClick={() => handleDelete(service.id)}
        title="Delete Service"
        aria-label={`Delete ${service.service_name}`}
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
                <div className="service-pagination">

                    <span>
                        Showing{" "}
                        {services.length === 0 ? 0 : startIndex + 1}
                        {" - "}
                        {Math.min(
                            startIndex + recordsPerPage,
                            services.length
                        )}
                        {" of "}
                        {services.length}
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

                <div className="service-delete-popup-overlay">

                    <div
                        className="service-delete-popup"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="service-delete-popup-title"
                    >

                        <div className="service-delete-popup-icon">
                            !
                        </div>

                        <h2 id="service-delete-popup-title">
                            Delete Service?
                        </h2>

                        <p>
                            Are you sure you want to delete this service?
                            This action cannot be undone.
                        </p>

                        <div className="service-delete-popup-actions">

                            <button
                                type="button"
                                className="service-delete-confirm-btn"
                                onClick={confirmDelete}
                                disabled={deleting}
                            >
                                {deleting
                                    ? "Deleting..."
                                    : "Yes, Delete"}
                            </button>

                            <button
                                type="button"
                                className="service-delete-cancel-btn"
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

export default ServiceMaster;
