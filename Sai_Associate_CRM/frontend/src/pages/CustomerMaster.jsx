
import { useEffect, useState } from "react";

import {
    getCountries,
    getCountryCallingCode,
    parsePhoneNumberFromString
} from "libphonenumber-js";

import {
    getCustomers,
    saveCustomer,
    updateCustomer,
    deleteCustomer,
    getCustomerById
} from "../services/customerService";

import "./CustomerMaster.css";

// --------------------------------------------------
// COUNTRY DATA
// --------------------------------------------------

const regionNames = new Intl.DisplayNames(["en"], {
    type: "region"
});

const COUNTRIES = getCountries()
    .map((code) => ({
        code,
        name: regionNames.of(code) || code,
        callingCode: getCountryCallingCode(code)
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

const INDIA_STATES = [
    "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar",
    "Chhattisgarh", "Goa", "Gujarat", "Haryana",
    "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala",
    "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
    "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan",
    "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
    "Uttar Pradesh", "Uttarakhand", "West Bengal",
    "Andaman and Nicobar Islands", "Chandigarh",
    "Dadra and Nagar Haveli and Daman and Diu", "Delhi",
    "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"
];

const emptyForm = {
    customer_name: "",
    email: "",
    address: "",
    pincode: "",
    city: "",
    state: "",
    country: "India",
    gst_number: "",
    notes: "",
    monthly_billing: false,
    contacts: [
        { contact_name: "", contact_number: "" }
    ]
};

// --------------------------------------------------
// COUNTRY HELPERS
// --------------------------------------------------

const getCountryCode = (countryName) => {
    return COUNTRIES.find(
        (country) => country.name === countryName
    )?.code;
};

const isIndia = (countryName) => countryName === "India";

// --------------------------------------------------
// VALIDATION FUNCTIONS
// --------------------------------------------------

const validateCustomerName = (value) => {
    const name = value.trim();

    if (!name) return "Customer name is required.";

    if (name.length < 2) {
        return "Name must contain at least 2 characters.";
    }

    if (name.length > 150) {
        return "Name cannot exceed 150 characters.";
    }

    if (!/^[\p{L}\p{M}\s.'-]+$/u.test(name)) {
        return "Enter a valid customer name.";
    }

    return "";
};

const validateEmail = (value) => {
    const email = value.trim();

    // Email is optional.
    if (!email) return "";

    if (email.length > 254) {
        return "Email address is too long.";
    }

    const emailRegex =
        /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

    if (!emailRegex.test(email)) {
        return "Enter a valid email address.";
    }

    return "";
};

const validateAddress = (value) => {
    // Address is optional.
    if (!value.trim()) return "";

    if (value.trim().length < 5) {
        return "Please enter a complete address.";
    }

    if (value.length > 1000) {
        return "Address cannot exceed 1000 characters.";
    }

    return "";
};

const validatePincode = (value, countryName) => {
    const pin = value.trim();

    // Pincode is optional.
    if (!pin) return "";

    if (isIndia(countryName)) {
        if (!/^[1-9][0-9]{5}$/.test(pin)) {
            return "Indian PIN code must contain 6 digits and cannot start with zero.";
        }
    } else {
        if (!/^[A-Za-z0-9][A-Za-z0-9\s-]{1,10}$/.test(pin)) {
            return "Enter a valid postal code.";
        }
    }

    return "";
};

const validateCity = (value) => {
    const city = value.trim();

    // City is optional.
    if (!city) return "";

    if (city.length > 100) {
        return "City cannot exceed 100 characters.";
    }

    if (!/^[\p{L}\p{M}\s.'-]+$/u.test(city)) {
        return "Enter a valid city name.";
    }

    return "";
};

const validateState = (value) => {
    // State is optional.
    if (!value.trim()) return "";

    if (value.trim().length > 100) {
        return "State cannot exceed 100 characters.";
    }

    return "";
};

const validateGST = (value, countryName) => {
    const taxNumber = value.trim().toUpperCase();

    // Tax ID is optional for all countries.
    if (!taxNumber) return "";

    if (taxNumber.length > 30) {
        return "Tax number cannot exceed 30 characters.";
    }

    if (isIndia(countryName)) {
        const gstRegex =
            /^(0[1-9]|[1-2][0-9]|3[0-8])[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

        if (!gstRegex.test(taxNumber)) {
            return "Enter a valid 15-character Indian GSTIN format.";
        }
    }

    return "";
};

const validateContactName = (value) => {
    const name = value.trim();

    if (!name) return "Contact name is required.";

    if (name.length < 2) {
        return "Contact name must contain at least 2 characters.";
    }

    if (!/^[\p{L}\p{M}\s.'-]+$/u.test(name)) {
        return "Enter a valid contact name.";
    }

    return "";
};

const validatePhone = (value, countryCode) => {
    const number = value.trim();

    if (!number) return "Contact number is required.";

    try {
        // If a country is selected, use that country's phone rules.
        // If country is blank, require an international number with +country code.
        const phone = countryCode
            ? parsePhoneNumberFromString(number, countryCode)
            : parsePhoneNumberFromString(number);

        if (!phone || !phone.isValid()) {
            return countryCode
                ? `Enter a valid ${countryCode} phone number.`
                : "Enter a valid international phone number with country code (for example, +919876543210).";
        }

        if (countryCode && phone.country !== countryCode) {
            return "Phone number does not match the selected country.";
        }

        return "";
    } catch {
        return "Enter a valid phone number.";
    }
};

// --------------------------------------------------
// MAIN COMPONENT
// --------------------------------------------------

function CustomerMaster() {
    const [formData, setFormData] = useState(emptyForm);
    const [customers, setCustomers] = useState([]);

    const [editingId, setEditingId] = useState(null);
    const [loading, setLoading] = useState(false);

    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("");

    const [errors, setErrors] = useState({});

    const [currentPage, setCurrentPage] = useState(1);

    const [viewCustomer, setViewCustomer] = useState(null);

    const [showDeletePopup, setShowDeletePopup] = useState(false);
    const [deleteCustomerId, setDeleteCustomerId] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const recordsPerPage = 5;

    const selectedCountryCode = formData.country
        ? getCountryCode(formData.country)
        : undefined;

    // --------------------------------------------------
    // FETCH CUSTOMERS
    // --------------------------------------------------

    const fetchCustomers = async () => {
        try {
            setLoading(true);

            const data = await getCustomers();

            setCustomers(data.customers || []);

        } catch (error) {
            setMessage(
                error.response?.data?.detail ||
                "Unable to fetch customers."
            );

            setMessageType("error");

        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCustomers();
    }, []);

    // --------------------------------------------------
    // NORMAL INPUT CHANGES
    // --------------------------------------------------

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previous) => ({
            ...previous,
            [name]: name === "gst_number"
                ? value.toUpperCase()
                : value
        }));

        setErrors((previous) => ({
            ...previous,
            [name]: ""
        }));

        setMessage("");
    };

    // --------------------------------------------------
    // COUNTRY CHANGE
    // --------------------------------------------------

    const handleCountryChange = (e) => {
        const countryName = e.target.value;

        setFormData((previous) => ({
            ...previous,
            country: countryName,
            state: "",
            pincode: "",
            contacts: previous.contacts.map((contact) => ({
                ...contact,
                contact_number: ""
            }))
        }));

        setErrors({});
        setMessage("");
    };

    // --------------------------------------------------
    // ADD CONTACT
    // --------------------------------------------------

    const addContact = () => {
        setFormData((previous) => ({
            ...previous,
            contacts: [
                ...previous.contacts,
                { contact_name: "", contact_number: "" }
            ]
        }));
    };

    // --------------------------------------------------
    // REMOVE CONTACT
    // --------------------------------------------------

    const removeContact = (index) => {
        if (formData.contacts.length === 1) {
            setMessage("At least one contact is required.");
            setMessageType("error");
            return;
        }

        setFormData((previous) => ({
            ...previous,
            contacts: previous.contacts.filter(
                (_, i) => i !== index
            )
        }));

        setErrors({});
    };

    // --------------------------------------------------
    // CONTACT INPUT CHANGES
    // --------------------------------------------------

    const handleContactChange = (index, field, value) => {
        setFormData((previous) => ({
            ...previous,
            contacts: previous.contacts.map((contact, i) =>
                i === index
                    ? { ...contact, [field]: value }
                    : contact
            )
        }));

        setErrors((previous) => ({
            ...previous,
            [`${field}_${index}`]: ""
        }));

        setMessage("");
    };

    // --------------------------------------------------
    // FORM VALIDATION
    // --------------------------------------------------

    const validateForm = () => {
        const newErrors = {};

        newErrors.customer_name =
            validateCustomerName(formData.customer_name);

        newErrors.email =
            validateEmail(formData.email);

        newErrors.address =
            validateAddress(formData.address);

        newErrors.pincode =
            validatePincode(formData.pincode, formData.country);

        newErrors.city =
            validateCity(formData.city);

        newErrors.state =
            validateState(formData.state);

        newErrors.gst_number =
            validateGST(formData.gst_number, formData.country);

        // Country is optional, so there is no country-required error.

        formData.contacts.forEach((contact, index) => {
            newErrors[`contact_name_${index}`] =
                validateContactName(contact.contact_name);

            newErrors[`contact_number_${index}`] =
                validatePhone(
                    contact.contact_number,
                    selectedCountryCode
                );
        });

        const cleanedErrors = Object.fromEntries(
            Object.entries(newErrors).filter(
                ([, value]) => value !== ""
            )
        );

        setErrors(cleanedErrors);

        return Object.keys(cleanedErrors).length === 0;
    };

    // --------------------------------------------------
    // SAVE / UPDATE CUSTOMER
    // --------------------------------------------------

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");
        setMessageType("");

        if (!validateForm()) {
            setMessage(
                "Please correct all highlighted fields before saving."
            );

            setMessageType("error");
            return;
        }

        const normalizedContacts = formData.contacts.map(
            (contact) => {
                const phone = selectedCountryCode
                    ? parsePhoneNumberFromString(
                        contact.contact_number.trim(),
                        selectedCountryCode
                    )
                    : parsePhoneNumberFromString(
                        contact.contact_number.trim()
                    );

                return {
                    contact_name: contact.contact_name.trim(),
                    contact_number: phone.number
                };
            }
        );

        const payload = {
            ...formData,
            customer_name: formData.customer_name.trim(),
            email: formData.email.trim().toLowerCase(),
            address: formData.address.trim(),
            pincode: formData.pincode.trim(),
            city: formData.city.trim(),
            state: formData.state.trim(),
            country: formData.country,
            gst_number: formData.gst_number.trim().toUpperCase(),
            notes: formData.notes.trim(),
            monthly_billing: formData.monthly_billing,
            contacts: normalizedContacts
        };

        try {
            setLoading(true);

            if (editingId !== null) {
                await updateCustomer(editingId, payload);

                setMessage("Customer updated successfully.");
            } else {
                await saveCustomer(payload);

                setMessage("Customer saved successfully.");
            }

            setMessageType("success");

            setFormData({
                ...emptyForm,
                contacts: [{ contact_name: "", contact_number: "" }]
            });

            setEditingId(null);
            setErrors({});
            setCurrentPage(1);

            await fetchCustomers();

        } catch (error) {
            const serverErrors =
                error.response?.data?.errors ||
                error.response?.data;

            setMessage(
                serverErrors?.detail ||
                serverErrors?.message ||
                serverErrors?.email?.[0] ||
                serverErrors?.customer_name?.[0] ||
                "Unable to save customer. Please check the details."
            );

            setMessageType("error");

        } finally {
            setLoading(false);
        }
    };

    // --------------------------------------------------
    // RESET FORM
    // --------------------------------------------------

    const handleCancel = () => {
        setFormData({
            ...emptyForm,
            contacts: [{ contact_name: "", contact_number: "" }]
        });

        setEditingId(null);
        setErrors({});
        setMessage("");
        setMessageType("");
    };

    // --------------------------------------------------
    // VIEW CUSTOMER
    // --------------------------------------------------

    const handleView = async (id) => {
        try {
            const data = await getCustomerById(id);
            setViewCustomer(data.customer);

        } catch (error) {
            setMessage("Unable to load customer details.");
            setMessageType("error");
        }
    };

    // --------------------------------------------------
    // EDIT CUSTOMER
    // --------------------------------------------------

    const handleEdit = async (id) => {
        try {
            setLoading(true);

            const data = await getCustomerById(id);
            const customer = data.customer;

            const savedCountry = COUNTRIES.find(
                (country) => country.name === customer.country
            );

            setFormData({
                customer_name: customer.customer_name || "",
                email: customer.email || "",
                address: customer.address || "",
                pincode: customer.pincode || "",
                city: customer.city || "",
                state: customer.state || "",
                country: savedCountry?.name || "",
                gst_number: customer.gst_number || "",
                notes: customer.notes || "",
                monthly_billing: Boolean(customer.monthly_billing),

                contacts: customer.contacts?.length
                    ? customer.contacts.map((contact) => ({
                        contact_name: contact.contact_name,
                        contact_number: contact.contact_number
                    }))
                    : [{ contact_name: "", contact_number: "" }]
            });

            setEditingId(customer.id);
            setErrors({});
            setMessage("");
            setViewCustomer(null);

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });

        } catch (error) {
            setMessage("Unable to load customer for editing.");
            setMessageType("error");

        } finally {
            setLoading(false);
        }
    };

    // --------------------------------------------------
    // DELETE CUSTOMER
    // --------------------------------------------------

    const handleDelete = (id) => {
        setDeleteCustomerId(id);
        setShowDeletePopup(true);
    };

    const confirmDelete = async () => {
        if (deleteCustomerId === null) return;

        try {
            setDeleting(true);

            await deleteCustomer(deleteCustomerId);

            setMessage("Customer deleted successfully.");
            setMessageType("success");

            setShowDeletePopup(false);
            setDeleteCustomerId(null);

            if (editingId === deleteCustomerId) {
                handleCancel();
            }

            await fetchCustomers();

        } catch (error) {
            setMessage("Unable to delete customer.");
            setMessageType("error");

            setShowDeletePopup(false);
            setDeleteCustomerId(null);

        } finally {
            setDeleting(false);
        }
    };

    // --------------------------------------------------
    // PAGINATION
    // --------------------------------------------------

    const totalPages = Math.max(
        1,
        Math.ceil(customers.length / recordsPerPage)
    );

    const startIndex = (currentPage - 1) * recordsPerPage;

    const currentCustomers = customers.slice(
        startIndex,
        startIndex + recordsPerPage
    );

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // --------------------------------------------------
    // FIELD ERROR
    // --------------------------------------------------

    const FieldError = ({ error }) => {
        if (!error) return null;

        return (
            <small className="customer-field-error" role="alert">
                {error}
            </small>
        );
    };

    // --------------------------------------------------
    // USER INTERFACE
    // --------------------------------------------------

    return (
        <div className="customer-master-page">

            <div className="customer-page-heading">
                <h1>Customer Master</h1>
                <p>Create and manage your customers.</p>
            </div>

            <form onSubmit={handleSubmit} noValidate>

                {/* CUSTOMER INFORMATION */}

                <section className="customer-form-card">

                    <h3>
                        {editingId !== null
                            ? "Edit Customer"
                            : "Customer Information"}
                    </h3>

                    <div className="customer-form-grid">

                        <div className="customer-field">
                            <label>Customer Name *</label>

                            <input
                                name="customer_name"
                                value={formData.customer_name}
                                onChange={handleChange}
                                placeholder="Enter customer name"
                                maxLength={150}
                            />

                            <FieldError error={errors.customer_name} />
                        </div>

                        <div className="customer-field">
                            <label>Email ID</label>

                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="example@gmail.com"
                                maxLength={254}
                            />

                            <FieldError error={errors.email} />
                        </div>

                        <div className="customer-field full-width">
                            <label>Address</label>

                            <textarea
                                name="address"
                                value={formData.address}
                                onChange={handleChange}
                                placeholder="Enter complete address"
                                rows="3"
                                maxLength={1000}
                            />

                            <FieldError error={errors.address} />
                        </div>

                        <div className="customer-field">
                            <label>Country</label>

                            <select
                                name="country"
                                value={formData.country}
                                onChange={handleCountryChange}
                            >
                                <option value="">Select Country</option>

                                {COUNTRIES.map((country) => (
                                    <option
                                        key={country.code}
                                        value={country.name}
                                    >
                                        {country.name} (+{country.callingCode})
                                    </option>
                                ))}
                            </select>

                            <FieldError error={errors.country} />
                        </div>

                        <div className="customer-field">
                            <label>
                                {isIndia(formData.country)
                                    ? "Pincode"
                                    : "Postal / ZIP Code"}
                            </label>

                            <input
                                name="pincode"
                                value={formData.pincode}
                                onChange={handleChange}
                                placeholder={
                                    isIndia(formData.country)
                                        ? "6-digit Indian PIN code"
                                        : "Enter postal / ZIP code"
                                }
                                maxLength={12}
                            />

                            <FieldError error={errors.pincode} />
                        </div>

                        <div className="customer-field">
                            <label>City</label>

                            <input
                                name="city"
                                value={formData.city}
                                onChange={handleChange}
                                placeholder="Enter city"
                                maxLength={100}
                            />

                            <FieldError error={errors.city} />
                        </div>

                        <div className="customer-field">
                            <label>State / Province</label>

                            {isIndia(formData.country) ? (
                                <select
                                    name="state"
                                    value={formData.state}
                                    onChange={handleChange}
                                >
                                    <option value="">Select State</option>

                                    {INDIA_STATES.map((state) => (
                                        <option key={state} value={state}>
                                            {state}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    name="state"
                                    value={formData.state}
                                    onChange={handleChange}
                                    placeholder="Enter state / province"
                                    maxLength={100}
                                />
                            )}

                            <FieldError error={errors.state} />
                        </div>

                        <div className="customer-field full-width">
                            <label>GST / Tax Identification Number (Optional)</label>

                            <input
                                name="gst_number"
                                value={formData.gst_number}
                                onChange={handleChange}
                                placeholder={
                                    isIndia(formData.country)
                                        ? "Enter Indian GSTIN if applicable"
                                        : "Enter tax identification number if applicable"
                                }
                                maxLength={30}
                            />

                            <FieldError error={errors.gst_number} />

                            <small>
                                Optional. Indian GSTIN format is checked
                                when India is selected.
                            </small>
                        </div>

                        <div className="customer-field full-width">
                            <label>Notes</label>

                            <textarea
                                name="notes"
                                value={formData.notes}
                                onChange={handleChange}
                                placeholder="Enter additional notes"
                                rows="3"
                                maxLength={2000}
                            />
                        </div>
                        <label className="monthly-billing">
                            <input type="checkbox" checked={formData.monthly_billing}
                                onChange={(event) => setFormData((current) => ({
                                    ...current, monthly_billing: event.target.checked,
                                }))} />
                            <span>
                                <strong>Monthly billing</strong>
                                <small>When saved, this party is added to the Party-wise report.</small>
                            </span>
                        </label>

                    </div>
                </section>

                {/* CONTACT DETAILS */}

                <section className="customer-form-card">

                    <div className="customer-contact-heading">
                        <h3>Contact Details</h3>

                        <button
                            type="button"
                            className="customer-add-contact-btn"
                            onClick={addContact}
                        >
                            + Add Contact
                        </button>
                    </div>

                    <p>
                        Add one or more contact persons for this customer.
                    </p>

                    {formData.contacts.map((contact, index) => (

                        <div
                            className="customer-contact-row"
                            key={index}
                        >

                            <div className="customer-field">
                                <label>Contact Name {index + 1} *</label>

                                <input
                                    value={contact.contact_name}
                                    onChange={(e) =>
                                        handleContactChange(
                                            index,
                                            "contact_name",
                                            e.target.value
                                        )
                                    }
                                    placeholder="Enter contact name"
                                    maxLength={100}
                                />

                                <FieldError
                                    error={errors[`contact_name_${index}`]}
                                />
                            </div>

                            <div className="customer-field">
                                <label>Contact Number {index + 1} *</label>

                                <div className="customer-phone-input">
                                    <span className="customer-phone-code">
                                        {selectedCountryCode
                                            ? `+${COUNTRIES.find(
                                                (country) =>
                                                    country.code === selectedCountryCode
                                            )?.callingCode}`
                                            : "International"}
                                    </span>

                                    <input
                                        type="tel"
                                        value={contact.contact_number}
                                        onChange={(e) =>
                                            handleContactChange(
                                                index,
                                                "contact_number",
                                                e.target.value
                                            )
                                        }
                                        placeholder="Enter phone number"
                                        maxLength={25}
                                    />
                                </div>

                                <FieldError
                                    error={errors[`contact_number_${index}`]}
                                />

                                <small>
                                    {selectedCountryCode
                                        ? "Number must follow the selected country's numbering rules."
                                        : "When Country is blank, enter the number with its international country code (for example, +919876543210)."}
                                </small>
                            </div>

                            <button
                                type="button"
                                className="customer-remove-contact-btn"
                                onClick={() => removeContact(index)}
                                disabled={formData.contacts.length === 1}
                                aria-label="Remove contact"
                                title="Remove contact"
                            >
                                ×
                            </button>

                        </div>
                    ))}

                    <div className="customer-form-actions">

                        <button
                            type="submit"
                            className="customer-save-btn"
                            disabled={loading}
                        >
                            {loading
                                ? "Please wait..."
                                : editingId !== null
                                    ? "Update Customer"
                                    : "Save Customer"}
                        </button>

                        <button
                            type="button"
                            className="customer-cancel-btn"
                            onClick={handleCancel}
                            disabled={loading}
                        >
                            Reset / Cancel
                        </button>

                    </div>

                </section>

            </form>

            {/* STATUS MESSAGE */}

            {message && (
                <p
                    className={`customer-message ${messageType}`}
                    role="status"
                >
                    {message}
                </p>
            )}

            {/* CUSTOMER GRID */}

            <section className="customer-table-card">

                <div className="customer-table-heading">
                    <h3>Customer Details</h3>
                    <span>Total Customers: {customers.length}</span>
                </div>

                <div className="customer-table-scroll">

                    <table className="customer-table">

                        <thead>
                            <tr>
                                <th>S.No</th>
                                <th>Customer Name</th>
                                <th>Email ID</th>
                                <th>Country</th>
                                <th>Contact Number</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>

                            {loading && customers.length === 0 ? (
                                <tr>
                                    <td colSpan="6">Loading customers...</td>
                                </tr>
                            ) : currentCustomers.length === 0 ? (
                                <tr>
                                    <td colSpan="6">No customers found.</td>
                                </tr>
                            ) : (
                                currentCustomers.map((customer, index) => (
                                    <tr key={customer.id}>

                                        <td>{startIndex + index + 1}</td>

                                        <td>{customer.customer_name}</td>

                                        <td>{customer.email || "-"}</td>

                                        <td>{customer.country || "-"}</td>

                                        <td>
                                            {customer.contacts?.[0]?.contact_number || "-"}
                                        </td>

                                        <td>
                                            <div className="customer-action-buttons">

                                                {/* VIEW ICON */}

                                                <button
                                                    type="button"
                                                    className="customer-icon-btn customer-view-icon"
                                                    title="View Details"
                                                    aria-label={`View ${customer.customer_name}`}
                                                    onClick={() => handleView(customer.id)}
                                                >
                                                    <svg
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                    >
                                                        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                                                        <circle cx="12" cy="12" r="3" />
                                                    </svg>
                                                </button>

                                                {/* EDIT ICON */}

                                                <button
                                                    type="button"
                                                    className="customer-icon-btn customer-edit-icon"
                                                    title="Edit Customer"
                                                    aria-label={`Edit ${customer.customer_name}`}
                                                    onClick={() => handleEdit(customer.id)}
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

                                                {/* DELETE ICON */}

                                                <button
                                                    type="button"
                                                    className="customer-icon-btn customer-delete-icon"
                                                    title="Delete Customer"
                                                    aria-label={`Delete ${customer.customer_name}`}
                                                    onClick={() => handleDelete(customer.id)}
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

                <div className="customer-pagination">

                    <span>
                        Showing {customers.length === 0 ? 0 : startIndex + 1}
                        {" - "}
                        {Math.min(startIndex + recordsPerPage, customers.length)}
                        {" of "}
                        {customers.length}
                    </span>

                    <div className="customer-pagination-buttons">

                        <button
                            type="button"
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage(currentPage - 1)}
                        >
                            Previous
                        </button>

                        <span>
                            Page {currentPage} of {totalPages}
                        </span>

                        <button
                            type="button"
                            disabled={currentPage >= totalPages}
                            onClick={() => setCurrentPage(currentPage + 1)}
                        >
                            Next
                        </button>

                    </div>

                </div>

            </section>

            {/* VIEW CUSTOMER POPUP */}

            {viewCustomer && (

                <div className="customer-popup-overlay">

                    <div className="customer-view-popup">

                        <div className="customer-popup-heading">
                            <h2>Customer Details</h2>

                            <button
                                type="button"
                                onClick={() => setViewCustomer(null)}
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>

                        <div className="customer-view-grid">

                            {[
                                ["Customer Name", viewCustomer.customer_name],
                                ["Email ID", viewCustomer.email],
                                ["Address", viewCustomer.address],
                                ["Postal Code", viewCustomer.pincode],
                                ["City", viewCustomer.city],
                                ["State / Province", viewCustomer.state],
                                ["Country", viewCustomer.country],
                                ["GST / Tax ID", viewCustomer.gst_number],
                                ["Monthly Billing", viewCustomer.monthly_billing ? "Enabled" : "Disabled"],
                                ["Notes", viewCustomer.notes]
                            ].map(([label, value]) => (

                                <div className="customer-view-item" key={label}>
                                    <strong>{label}</strong>
                                    <span>{value || "-"}</span>
                                </div>

                            ))}

                        </div>

                        <h3>Contact Persons</h3>

                        <div className="customer-view-contacts">

                            {viewCustomer.contacts?.map((contact) => (

                                <div
                                    key={contact.id}
                                    className="customer-view-contact"
                                >
                                    <strong>{contact.contact_name}</strong>
                                    <span>{contact.contact_number}</span>
                                </div>

                            ))}

                        </div>

                        <button
                            type="button"
                            className="customer-popup-close-btn"
                            onClick={() => setViewCustomer(null)}
                        >
                            Close
                        </button>

                    </div>

                </div>
            )}

            {/* DELETE CONFIRMATION POPUP */}

            {showDeletePopup && (

                <div className="customer-popup-overlay">

                    <div className="customer-delete-popup">

                        <h2>Delete Customer?</h2>

                        <p>
                            Are you sure you want to delete this customer
                            and all associated contacts?
                        </p>

                        <div className="customer-delete-popup-actions">

                            <button
                                type="button"
                                className="customer-delete-confirm-btn"
                                onClick={confirmDelete}
                                disabled={deleting}
                            >
                                {deleting ? "Deleting..." : "Yes, Delete"}
                            </button>

                            <button
                                type="button"
                                className="customer-cancel-btn"
                                onClick={() => {
                                    if (!deleting) {
                                        setShowDeletePopup(false);
                                        setDeleteCustomerId(null);
                                    }
                                }}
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

export default CustomerMaster;
