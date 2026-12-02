
import { useEffect, useState } from "react";

import {
    getProductGroups,
    getProducts,
    saveProduct,
    updateProduct,
    deleteProduct
} from "../services/productService";

import "./ProductMaster.css";

function ProductMaster() {
    const [groups, setGroups] = useState([]);
    const [products, setProducts] = useState([]);

    const [selectedGroup, setSelectedGroup] = useState("");
    const [productName, setProductName] = useState("");

    const [editingId, setEditingId] = useState(null);
    const [deleteId, setDeleteId] = useState(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [currentPage, setCurrentPage] = useState(1);
    const recordsPerPage = 10;

    useEffect(() => {
        loadInitialData();
    }, []);

    const loadInitialData = async () => {
        setLoading(true);
        setError("");

        try {
            const [groupData, productData] = await Promise.all([
                getProductGroups(),
                getProducts()
            ]);

            setGroups(groupData.groups || []);
            setProducts(productData.products || []);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load product details."
            );
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setSelectedGroup("");
        setProductName("");
        setEditingId(null);
        setMessage("");
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        const trimmedName = productName.trim();

        if (!selectedGroup) {
            setError("Please select a group.");
            return;
        }

        if (!trimmedName) {
            setError("Please enter a product name.");
            return;
        }

        const productData = {
            group: Number(selectedGroup),
            product_name: trimmedName
        };

        setSaving(true);

        try {
            if (editingId) {
                await updateProduct(editingId, productData);
                setMessage("Product updated successfully.");
            } else {
                await saveProduct(productData);
                setMessage("Product saved successfully.");
                setCurrentPage(1);
            }

            setSelectedGroup("");
            setProductName("");
            setEditingId(null);

            const data = await getProducts();
            setProducts(data.products || []);
        } catch (err) {
            const responseErrors = err.response?.data?.errors;

            if (responseErrors) {
                const firstError = Object.values(responseErrors).flat()[0];
                setError(firstError || "Unable to save product.");
            } else {
                setError(
                    err.response?.data?.message ||
                    "Unable to save product. Please try again."
                );
            }
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (product) => {
        setEditingId(product.id);
        setSelectedGroup(String(product.group));
        setProductName(product.product_name);

        setMessage("");
        setError("");

        document
            .querySelector(".dashboard-content")
            ?.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleDelete = async () => {
        if (!deleteId) return;

        setError("");
        setMessage("");

        try {
            await deleteProduct(deleteId);

            setDeleteId(null);
            setMessage("Product deleted successfully.");

            const data = await getProducts();
            const updatedProducts = data.products || [];

            setProducts(updatedProducts);

            const lastPage = Math.max(
                1,
                Math.ceil(updatedProducts.length / recordsPerPage)
            );

            if (currentPage > lastPage) {
                setCurrentPage(lastPage);
            }
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete product."
            );
            setDeleteId(null);
        }
    };

    const indexOfLastRecord = currentPage * recordsPerPage;
    const indexOfFirstRecord = indexOfLastRecord - recordsPerPage;

    const currentProducts = products.slice(
        indexOfFirstRecord,
        indexOfLastRecord
    );

    const totalPages = Math.max(
        1,
        Math.ceil(products.length / recordsPerPage)
    );

    const handlePageChange = (page) => {
        if (page >= 1 && page <= totalPages) {
            setCurrentPage(page);
        }
    };

    return (
        <div className="product-master-page">

            {/* Page Heading */}
            <div className="product-page-heading">
                <h2>Product Master</h2>
                <p>Manage your products by group.</p>
            </div>

            {/* Product Form */}
            <div className="product-form-card">

                <h3>
                    {editingId ? "Update Product" : "Add Product"}
                </h3>

                <form
                    className="product-form"
                    onSubmit={handleSubmit}
                >

                    <div className="product-input-area">

                        <div className="product-form-group">
                            <label htmlFor="product-group">
                                Group Name <span>*</span>
                            </label>

                            <select
                                id="product-group"
                                value={selectedGroup}
                                onChange={(e) =>
                                    setSelectedGroup(e.target.value)
                                }
                                disabled={saving || groups.length === 0}
                            >
                                <option value="">
                                    {groups.length === 0
                                        ? "No groups available"
                                        : "Select Group"}
                                </option>

                                {groups.map((group) => (
                                    <option
                                        key={group.id}
                                        value={group.id}
                                    >
                                        {group.group_name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="product-form-group">
                            <label htmlFor="product-name">
                                Product Name <span>*</span>
                            </label>

                            <input
                                id="product-name"
                                type="text"
                                placeholder="Enter product name"
                                value={productName}
                                onChange={(e) =>
                                    setProductName(e.target.value)
                                }
                                maxLength={100}
                                disabled={saving}
                            />
                        </div>

                    </div>

                    {/* Messages */}
                    {message && (
                        <div className="product-success-message">
                            {message}
                        </div>
                    )}

                    {error && (
                        <div className="product-error-message">
                            {error}
                        </div>
                    )}

                    {/* Form Buttons */}
                    <div className="product-form-actions">

                        <button
                            type="submit"
                            className="product-save-btn"
                            disabled={saving || groups.length === 0}
                        >
                            {saving
                                ? "Please wait..."
                                : editingId
                                    ? "Update"
                                    : "Save"}
                        </button>

                        <button
                            type="button"
                            className="product-cancel-btn"
                            onClick={resetForm}
                            disabled={saving}
                        >
                            Cancel
                        </button>

                    </div>

                </form>
            </div>

            {/* Product Grid */}
            <div className="product-table-card">

                <div className="product-table-heading">
                    <h3>Product List</h3>
                    <span>Total Records: {products.length}</span>
                </div>

                {loading ? (
                    <div className="product-loading">
                        Loading products...
                    </div>
                ) : (
                    <>
                        <div className="product-table-wrapper">

                            <table className="product-table">

                                <thead>
                                    <tr>
                                        <th>S.No</th>
                                        <th>Group Name</th>
                                        <th>Product Name</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>

                                    {currentProducts.length > 0 ? (
                                        currentProducts.map(
                                            (product, index) => (
                                                <tr key={product.id}>

                                                    <td>
                                                        {indexOfFirstRecord +
                                                            index + 1}
                                                    </td>

                                                    <td>
                                                        {product.group_name}
                                                    </td>

                                                    <td>
                                                        {product.product_name}
                                                    </td>

                                                    <td>
                                                        
<div className="product-action-buttons">

    {/* Edit Icon */}
    <button
        type="button"
        className="product-icon-btn product-edit-icon"
        onClick={() => handleEdit(product)}
        title="Edit Product"
        aria-label={`Edit ${product.product_name}`}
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
        className="product-icon-btn product-delete-icon"
        onClick={() => setDeleteId(product.id)}
        title="Delete Product"
        aria-label={`Delete ${product.product_name}`}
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
                                            )
                                        )
                                    ) : (
                                        <tr>
                                            <td
                                                colSpan="4"
                                                className="product-no-data"
                                            >
                                                No products found.
                                            </td>
                                        </tr>
                                    )}

                                </tbody>

                            </table>

                        </div>

                        {/* Pagination */}
                        {products.length > recordsPerPage && (
                            <div className="product-pagination">

                                <button
                                    type="button"
                                    onClick={() =>
                                        handlePageChange(currentPage - 1)
                                    }
                                    disabled={currentPage === 1}
                                >
                                    Previous
                                </button>

                                <span>
                                    Page {currentPage} of {totalPages}
                                </span>

                                <button
                                    type="button"
                                    onClick={() =>
                                        handlePageChange(currentPage + 1)
                                    }
                                    disabled={currentPage === totalPages}
                                >
                                    Next
                                </button>

                            </div>
                        )}
                    </>
                )}

            </div>

            {/* Delete Confirmation Popup */}
            {deleteId !== null && (
                <div className="product-popup-overlay">

                    <div className="product-delete-popup">

                        <h3>Delete Product</h3>

                        <p>
                            Are you sure you want to delete this product?
                        </p>

                        <div className="product-popup-actions">

                            <button
                                type="button"
                                className="product-confirm-delete-btn"
                                onClick={handleDelete}
                            >
                                Yes, Delete
                            </button>

                            <button
                                type="button"
                                className="product-cancel-btn"
                                onClick={() => setDeleteId(null)}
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

export default ProductMaster;
