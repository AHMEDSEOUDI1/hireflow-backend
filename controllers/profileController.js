const { db } = require('../db');
const bcrypt = require('bcrypt');
const {
    validatePassword,
    sanitizeText,
    validateLength,
    validatePhone
} = require('../utils/validators');

// The logged-in user's OWN account. The id always comes from the token (req.user.id),
// never from the URL, so nobody can change another person's profile.

const getProfile = async (req, res) => {
    try {
        const query = `SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
            PHONE AS phone, HEADLINE AS headline FROM USERS WHERE ID = ?`;
        const [users] = await db.query(query, [req.user.id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        return res.status(200).json({
            data: users[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// body: { username, phone, headline }
const updateProfile = async (req, res) => {
    const username = sanitizeText(req.body.username);
    const phone = sanitizeText(req.body.phone);
    const headline = sanitizeText(req.body.headline);

    const usernameError = validateLength(username, 'username', 2, 50);
    if (usernameError) {
        return res.status(400).json({
            message: usernameError
        });
    }

    const phoneError = validatePhone(phone);
    if (phoneError) {
        return res.status(400).json({
            message: phoneError
        });
    }

    if (headline) {
        const headlineError = validateLength(headline, 'headline', 2, 120);
        if (headlineError) {
            return res.status(400).json({
                message: headlineError
            });
        }
    }

    try {
        const query = `UPDATE USERS SET USERNAME = ?, PHONE = ?, HEADLINE = ? WHERE ID = ?`;
        const [result] = await db.query(query, [username, phone || null, headline || null, req.user.id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const updatedUserQuery = `SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
            PHONE AS phone, HEADLINE AS headline FROM USERS WHERE ID = ?`;
        const [updatedUser] = await db.query(updatedUserQuery, [req.user.id]);

        return res.status(200).json({
            message: "Profile updated successfully",
            data: updatedUser[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

// body: { currentPassword, newPassword }
const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword) {
        return res.status(400).json({
            message: "Current password is required"
        });
    }

    const passwordError = validatePassword(newPassword);
    if (passwordError) {
        return res.status(400).json({
            message: passwordError
        });
    }

    try {
        const selectQuery = `SELECT PASSWORD AS password FROM USERS WHERE ID = ?`;
        const [users] = await db.query(selectQuery, [req.user.id]);

        if (users.length === 0) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        // Compare entered password with stored hash
        const isMatch = await bcrypt.compare(currentPassword, users[0].password);

        if (!isMatch) {
            return res.status(401).json({
                message: "Current password is incorrect"
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 12);

        const query = `UPDATE USERS SET PASSWORD = ? WHERE ID = ?`;
        await db.query(query, [hashedPassword, req.user.id]);

        // Log in again with the new password
        res.clearCookie('jwt', {
            httpOnly: true,
            secure: false, // Set to true in production
            sameSite: 'lax'
        });

        return res.status(200).json({
            message: "Password changed. Please log in again."
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

const deleteOwnAccount = async (req, res) => {
    try {
        // There must always be at least one admin
        if (req.user.role === 'admin') {
            const adminsQuery = `SELECT ID AS id FROM USERS WHERE ROLE = 'admin'`;
            const [admins] = await db.query(adminsQuery);

            if (admins.length <= 1) {
                return res.status(400).json({
                    message: "The last admin account cannot be deleted"
                });
            }
        }

        // Delete the user's applications first (no ON DELETE CASCADE in the table)
        const deleteApplicationsQuery = `DELETE FROM APPLICATIONS WHERE USER_ID = ?`;
        await db.query(deleteApplicationsQuery, [req.user.id]);

        const query = `DELETE FROM USERS WHERE ID = ?`;
        await db.query(query, [req.user.id]);

        res.clearCookie('jwt', {
            httpOnly: true,
            secure: false, // Set to true in production
            sameSite: 'lax'
        });

        return res.status(200).json({
            message: "Account deleted"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

module.exports = {
    getProfile,
    updateProfile,
    changePassword,
    deleteOwnAccount
};
