const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
    const token = req.cookies.jwt;

    if (!token){
        return res.status(401).json({
            message: "Authentication required: No token provided"
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = {
            id: decoded.id,
            role: decoded.role
        }

        next();

    } catch (error){
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

}

// next() is called inside the callback, so a non-candidate never reaches the route
const verifyUser = (req, res, next) =>{
    verifyToken(req, res, ()=>{
        if (req.user.role != 'user'){
            return res.status(403).json({
                message: "Access denied: candidates only"
            });
        }

        next();
    });
}

// next() is called inside the callback, so a non-admin never reaches the route
const verifyAdmin = (req, res, next) =>{
    verifyToken(req, res, ()=>{
        if (req.user.role != 'admin'){
            return res.status(403).json({
                message: "Access denied: admin only"
            });
        }

        next();
    });
}

module.exports = {
    verifyToken,
    verifyUser,
    verifyAdmin
}
