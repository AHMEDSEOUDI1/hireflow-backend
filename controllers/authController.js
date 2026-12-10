const bcrypt = require('bcrypt');
const { db } = require('../db');
const dotenv = require('dotenv');
const {
    sanitizeInput,
    validateRequired,
    validateEmail,
    validatePassword,
    sanitizeText,
    validateLength
} = require('../utils/validators');
const signToken = require('../utils/signToken');

dotenv.config();

const registerUser = async (req, res) => {
    const { username, email, password } = req.body;

    // 1. Clean input
    const cleanUsername = sanitizeText(username);
    const cleanEmail = sanitizeInput(email);

    // Do NOT trim or lowercase passwords
    const cleanPassword = password;

    // 2. Check required fields
    const requiredError = validateRequired(
        {
            username: cleanUsername,
            email: cleanEmail,
            password: cleanPassword
        },
        ['username', 'email', 'password']
    );

    if (requiredError) {
        return res.status(400).json({
            message: requiredError
        });
    }

    // 3. Validate name
    const usernameError = validateLength(cleanUsername, 'username', 2, 50);

    if (usernameError) {
        return res.status(400).json({
            message: usernameError
        });
    }

    // 4. Validate email
    const emailError = validateEmail(cleanEmail);

    if (emailError) {
        return res.status(400).json({
            message: emailError
        });
    }

    // 5. Validate password
    const passwordError = validatePassword(cleanPassword);

    if (passwordError) {
        return res.status(400).json({
            message: passwordError
        });
    }

    // 6. Hash password using bcrypt
    try {
        const hashedPassword = await bcrypt.hash(cleanPassword, 12);

        // 7. Parameterized query
        const query = `
            INSERT INTO USERS (USERNAME, EMAIL, PASSWORD, ROLE)
            VALUES (?, ?, ?, ?)
        `;

        const [result] = await db.query(query, [
            cleanUsername,
            cleanEmail,
            hashedPassword,
            'user'
        ]);

        // create token
        const token = signToken(result.insertId, 'user');

        // set token in cookie
        res.cookie('jwt', token, {
            httpOnly: true,
            secure: false, // Set to true in production
            sameSite: 'lax', // Adjust based on your needs
            maxAge: 60 * 60 * 1000 // 1 hour
        });

        return res.status(201).json({
            message: 'User registered successfully',
            user: {
                id: result.insertId,
                username: cleanUsername,
                email: cleanEmail,
                role: 'user'
            }
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Email already exists'
            });
        }

        console.error(error);
        return res.status(500).json({
            message: 'Registration error'
        });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body;

    const cleanEmail = sanitizeInput(email);

    if (!cleanEmail || !password) {
        return res.status(400).json({
            message: 'Please provide both email and password.'
        });
    }

    // Parameterized query prevents SQL injection
    const query = `
        SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role, PASSWORD AS password
        FROM USERS WHERE EMAIL = ?
    `;

    try {
        const [users] = await db.query(query, [
            cleanEmail
        ]);

        if (users.length === 0) {
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        const user = users[0];

        // Compare entered password with stored hash
        const isMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: 'Invalid email or password.'
            });
        }

        // create token
        const token = signToken(user.id, user.role);

        // Set token in cookie
        res.cookie('jwt', token, {
            httpOnly: true,
            secure: false, // Set to true in production
            sameSite: 'lax',
            maxAge: 60 * 60 * 1000 // 1 hour
        });

        return res.status(200).json({
            message: 'User logged in successfully',
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Login error'
        });
    }
};

const logoutUser = (req, res) => {
    res.clearCookie('jwt', {
        httpOnly: true,
        secure: false, // Set to true in production
        sameSite: 'lax'
    });

    return res.status(200).json({
        message: 'User logged out successfully'
    });
};

// Every page calls this to know who is logged in (never sends the password hash)
const getCurrentUser = async (req, res) => {
    try {
        const query = `
            SELECT ID AS id, USERNAME AS username, EMAIL AS email, ROLE AS role,
                   PHONE AS phone, HEADLINE AS headline
            FROM USERS WHERE ID = ?
        `;
        const [users] = await db.query(query, [req.user.id]);

        if (users.length === 0) {
            res.clearCookie('jwt', {
                httpOnly: true,
                secure: false, // Set to true in production
                sameSite: 'lax'
            });

            return res.status(401).json({
                message: 'Account no longer exists'
            });
        }

        return res.status(200).json({
            user: users[0]
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: 'Database error'
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser
};
