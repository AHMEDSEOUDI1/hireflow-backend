const { db } = require('../db');

// Every status in the APPLICATIONS table
const STATUSES = ['submitted', 'screening', 'interview', 'offered', 'hired', 'rejected', 'withdrawn'];

// Counts the rows where field has the given value (counted here, not with COUNT in SQL)
const countRows = (rows, field, value) => {
    let total = 0;

    for (const row of rows) {
        if (row[field] === value) {
            total++;
        }
    }

    return total;
};

// Numbers for the HR dashboard
const getDashboardStats = async (req, res) => {
    try {
        const usersQuery = `SELECT ROLE AS role FROM USERS`;
        const [users] = await db.query(usersQuery);

        const jobsQuery = `SELECT STATUS AS status FROM JOBS`;
        const [jobs] = await db.query(jobsQuery);

        const applicationsQuery = `SELECT STATUS AS status FROM APPLICATIONS`;
        const [applications] = await db.query(applicationsQuery);

        // Number of applications in each status
        const byStatus = {};
        for (const status of STATUSES) {
            byStatus[status] = countRows(applications, 'status', status);
        }

        return res.status(200).json({
            data: {
                candidates: countRows(users, 'role', 'user'),
                openJobs: countRows(jobs, 'status', 'open'),
                closedJobs: countRows(jobs, 'status', 'closed'),
                applications: applications.length,
                applicationsByStatus: byStatus
            }
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Database error"
        });
    }
};

module.exports = {
    getDashboardStats
};
