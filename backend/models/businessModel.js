
const { pool } = require("../config/db");

// ============================================
// CREATE BUSINESS
// ============================================

async function createBusiness(businessData, userId) {
    const {
        business_name,
        business_type,
        description,
        email,
        phone,
        country,
        currency,
        timezone,
        address
    } = businessData;

    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        // Create business
        const [businessResult] = await connection.execute(
            `INSERT INTO businesses (
                business_name,
                business_type,
                description,
                email,
                phone,
                country,
                currency,
                timezone,
                address,
                created_by_user_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                business_name,
                business_type,
                description || null,
                email || null,
                phone || null,
                country || "Kenya",
                currency || "KES",
                timezone || "Africa/Nairobi",
                address || null,
                userId
            ]
        );

        const businessId = businessResult.insertId;

        // Add creator as business owner
        await connection.execute(
            `INSERT INTO business_members (
                business_id,
                user_id,
                role,
                status
            ) VALUES (?, ?, 'owner', 'active')`,
            [businessId, userId]
        );

        await connection.commit();

        return getBusinessById(businessId);

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}


// ============================================
// GET BUSINESS BY ID
// ============================================

async function getBusinessById(businessId) {
    const [rows] = await pool.execute(
        `SELECT
            business_id,
            business_name,
            business_type,
            description,
            email,
            phone,
            country,
            currency,
            timezone,
            address,
            logo_url,
            status,
            created_by_user_id,
            created_at,
            updated_at
         FROM businesses
         WHERE business_id = ?
         LIMIT 1`,
        [businessId]
    );

    return rows[0] || null;
}


// ============================================
// GET ALL BUSINESSES FOR A USER
// ============================================

async function getUserBusinesses(userId) {
    const [rows] = await pool.execute(
        `SELECT
            b.business_id,
            b.business_name,
            b.business_type,
            b.description,
            b.email,
            b.phone,
            b.country,
            b.currency,
            b.timezone,
            b.address,
            b.logo_url,
            b.status AS business_status,
            b.created_at,
            bm.member_id,
            bm.role,
            bm.status AS membership_status,
            bm.joined_at
         FROM business_members bm
         INNER JOIN businesses b
            ON bm.business_id = b.business_id
         WHERE bm.user_id = ?
         AND bm.status = 'active'
         ORDER BY bm.created_at DESC`,
        [userId]
    );

    return rows;
}


// ============================================
// UPDATE BUSINESS
// ============================================

async function updateBusiness(businessId, businessData) {
    const allowedFields = [
        "business_name",
        "business_type",
        "description",
        "email",
        "phone",
        "country",
        "currency",
        "timezone",
        "address",
        "logo_url"
    ];

    const fields = [];
    const values = [];

    for (const field of allowedFields) {
        if (
            Object.prototype.hasOwnProperty.call(
                businessData,
                field
            )
        ) {
            fields.push(`${field} = ?`);
            values.push(businessData[field]);
        }
    }

    // Nothing to update
    if (fields.length === 0) {
        return getBusinessById(businessId);
    }

    values.push(businessId);

    await pool.execute(
        `UPDATE businesses
         SET ${fields.join(", ")}
         WHERE business_id = ?`,
        values
    );

    return getBusinessById(businessId);
}


// ============================================
// EXPORT FUNCTIONS
// ============================================

module.exports = {
    createBusiness,
    getBusinessById,
    getUserBusinesses,
    updateBusiness
};
