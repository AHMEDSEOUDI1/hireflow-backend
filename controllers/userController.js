const { db } = require('../db');
const bcrypt = require('bcrypt');
const {
    sanitizeInput,
    validateEmail,
    validatePassword,
    sanitizeText,
    validateLength
} = require('../utils/validators');

// Admin only (see routes/userRoutes.js)

// Retrieve all users
const retrieveAllUsers = async (req, res) => {
    try {
        const query = `SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
            PHONE AS phone, HEADLINE AS headline FROM USERS`;
        const [users] = await db.query(query);

        return res.status(200).json({
            status: "success",
            results: users.length,
            data: users
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error",
        });
    }
};

const createUser = async (req, res) => {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password || !role) {
        return res.status(400).json({
            message: "Please provide all required fields"
        });
    }

    const cleanUsername = sanitizeText(username);
    const cleanEmail = sanitizeInput(email);

    const usernameError = validateLength(cleanUsername, 'username', 2, 50);
    if (usernameError) {
        return res.status(400).json({
            message: usernameError
        });
    }

    const emailError = validateEmail(cleanEmail);
    if (emailError) {
        return res.status(400).json({
            message: emailError
        });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
        return res.status(400).json({
            message: passwordError
        });
    }

    if (role !== 'admin' && role !== 'user') {
        return res.status(400).json({
            message: "Role must be admin or user"
        });
    }

    const query = `INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE)
    VALUES(?, ?, ?, ?)
    `;

    try {
        const hashedPassword = await bcrypt.hash(password, 12);

        const [result] = await db.query(query, [cleanUsername, cleanEmail, hashedPassword, role]);

        const createdUserQuery = `SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
            PHONE AS phone, HEADLINE AS headline FROM USERS WHERE ID = ?`;

        const [newUser] = await db.query(createdUserQuery, [result.insertId]);

        return res.status(201).json({
            message: "User created successfully",
            data: newUser[0]
        });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// Retrieve a specific user by ID
const retrieveUserById = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid user ID"
        });
    }

    const query = `SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
        PHONE AS phone, HEADLINE AS headline FROM USERS WHERE ID = ?`;

    try {
        const [users] = await db.query(query, [id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            status: "success",
            data: users[0]
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error",
        });
    }
};

// Update a specific user by ID partial update
const updateUserById = async (req, res) => {
    const id = Number(req.params.id);
    const { username, email, password, role } = req.body;

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid user ID"
        });
    }

    if (!username && !email && !password && !role) {
        return res.status(400).json({
            message: "Please provide at least one field to update."
        });
    }

    try {
        const selectQuery = `SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
            PHONE AS phone, HEADLINE AS headline FROM USERS WHERE ID = ?`;
        const [users] = await db.query(selectQuery, [id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Keep the old value for every field that was not sent
        const updatedUsername = sanitizeText(username || users[0].username);
        const updatedEmail = sanitizeInput(email || users[0].email);
        const updatedRole = role || users[0].role;

        const usernameError = validateLength(updatedUsername, 'username', 2, 50);
        if (usernameError) {
            return res.status(400).json({
                message: usernameError
            });
        }

        const emailError = validateEmail(updatedEmail);
        if (emailError) {
            return res.status(400).json({
                message: emailError
            });
        }

        if (updatedRole !== 'admin' && updatedRole !== 'user') {
            return res.status(400).json({
                message: "Role must be admin or user"
            });
        }

        if (password) {
            const passwordError = validatePassword(password);
            if (passwordError) {
                return res.status(400).json({
                    message: passwordError
                });
            }
        }

        // There must always be at least one admin
        if (users[0].role === 'admin' && updatedRole === 'user') {
            const adminsQuery = `SELECT ID AS id FROM USERS WHERE ROLE = 'admin'`;
            const [admins] = await db.query(adminsQuery);

            if (admins.length <= 1) {
                return res.status(400).json({
                    message: "The last admin cannot become a normal user"
                });
            }
        }

        const query = `UPDATE USERS SET USERNAME = ?, EMAIL = ?, ROLE = ? WHERE ID = ?`;
        await db.query(query, [updatedUsername, updatedEmail, updatedRole, id]);

        // A new password is hashed before it is saved
        if (password) {
            const hashedPassword = await bcrypt.hash(password, 12);
            const passwordQuery = `UPDATE USERS SET PASSWORD = ? WHERE ID = ?`;
            await db.query(passwordQuery, [hashedPassword, id]);
        }

        const updatedUserQuery = `SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
            PHONE AS phone, HEADLINE AS headline FROM USERS WHERE ID = ?`;
        const [updatedUser] = await db.query(updatedUserQuery, [id]);

        return res.status(200).json({
            message: "User updated successfully",
            data: updatedUser[0]
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        console.error(error);
        return res.status(500).json({
            message: "Database error",
        });
    }
};

// Delete a specific user by ID
const deleteUserById = async (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({
            message: "Invalid user ID"
        });
    }

    if (id === req.user.id) {
        return res.status(400).json({
            message: "You cannot delete your own account here"
        });
    }

    try {
        // Delete the user's applications first (no ON DELETE CASCADE in the table)
        const deleteApplicationsQuery = `DELETE FROM APPLICATIONS WHERE USER_ID = ?`;
        await db.query(deleteApplicationsQuery, [id]);

        const query = `DELETE FROM USERS WHERE ID = ?`;
        const [result] = await db.query(query, [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            message: "User deleted successfully"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error",
        });
    }
};

module.exports = {
    retrieveAllUsers,
    createUser,
    retrieveUserById,
    updateUserById,
    deleteUserById
};
