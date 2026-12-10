const sanitizeInput = (value) => {
    if (typeof value !== 'string') return '';
    return value.trim().toLowerCase();
};

const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return typeof email === 'string' && emailRegex.test(email);
};

const isStrongPassword = (password) => {
    if (typeof password !== 'string') return false;

    const passRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
    return passRegex.test(password);
};

const validateRequired = (fields, requiredKeys) => {
    for (const key of requiredKeys) {
        if (typeof fields[key] !== 'string' ||
            !fields[key].trim()) {
            return `${key} is required`;
        }
    }
    return null;
};

const validateEmail = (email) => {
    if (!email) return 'Email is required';
    if (!isValidEmail(email)) return 'Invalid email format';
    return null;
};

const validatePassword = (password) => {
    if (!password) return 'Password is required';
    if (!isStrongPassword(password)) {
        return 'Password must have 8+ chars, upper, lower, number, and special char';
    }
    return null;
};

// Trim text input without lowercasing it (names and job details keep their capital letters)
const sanitizeText = (value) => {
    if (typeof value !== 'string') return '';
    return value.trim();
};

// Text must be between min and max characters
const validateLength = (value, field, min, max) => {
    if (typeof value !== 'string') return `${field} is required`;
    if (value.length < min) return `${field} must be at least ${min} characters`;
    if (value.length > max) return `${field} must be at most ${max} characters`;
    return null;
};

// Optional phone number: digits, spaces, +, - and 7-20 characters
const validatePhone = (phone) => {
    if (!phone) return null;
    if (!/^\+?[0-9 -]{7,20}$/.test(phone)) return 'Invalid phone number';
    return null;
};

// Date in the format YYYY-MM-DD
const isValidDate = (value) => {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
};

module.exports = {
    sanitizeInput,
    isValidEmail,
    isStrongPassword,
    validateRequired,
    validateEmail,
    validatePassword,
    sanitizeText,
    validateLength,
    validatePhone,
    isValidDate
};
