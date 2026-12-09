const { pool } = require("../config/db");

// ADD BUSINESS MEMBER
async function addBusinessMember(businessId, userId, role) {
  const [existing] = await pool.execute(
    `SELECT member_id FROM business_members
         WHERE business_id = ? AND user_id = ? LIMIT 1`,
    [businessId, userId],
  );

  if (existing.length > 0) {
    throw new Error("This user is already a member of this business.");
  }

  const [result] = await pool.execute(
    `INSERT INTO business_members (business_id, user_id, role, status)
         VALUES (?, ?, ?, 'invited')`,
    [businessId, userId, role],
  );

  return getBusinessMemberById(businessId, result.insertId);
}

// GET BUSINESS MEMBER BY ID
async function getBusinessMemberById(businessId, memberId) {
  const [rows] = await pool.execute(
    `SELECT
            bm.member_id,
            bm.business_id,
            bm.user_id,
            bm.role,
            bm.status,
            bm.created_at,
            u.full_name,
            u.email,
            u.phone
         FROM business_members bm
         JOIN users u ON bm.user_id = u.user_id
         WHERE bm.business_id = ?
         AND bm.member_id = ?
         LIMIT 1`,
    [businessId, memberId],
  );

  return rows[0] || null;
}

// GET ALL BUSINESS MEMBERS
async function getBusinessMembers(businessId) {
  const [rows] = await pool.execute(
    `SELECT
            bm.member_id,
            bm.business_id,
            bm.user_id,
            bm.role,
            bm.status,
            bm.created_at,
            u.full_name,
            u.email,
            u.phone
         FROM business_members bm
         JOIN users u ON bm.user_id = u.user_id
         WHERE bm.business_id = ?
         ORDER BY bm.created_at DESC`,
    [businessId],
  );

  return rows;
}

// GET BUSINESS MEMBERSHIP
async function getBusinessMembership(businessId, userId) {
  const [rows] = await pool.execute(
    `SELECT
            member_id,
            business_id,
            user_id,
            role,
            status
         FROM business_members
         WHERE business_id = ?
         AND user_id = ?
         LIMIT 1`,
    [businessId, userId],
  );

  return rows[0] || null;
}

// UPDATE MEMBER ROLE
async function updateMemberRole(businessId, memberId, role) {
  await pool.execute(
    `UPDATE business_members
         SET role = ?
         WHERE business_id = ?
         AND member_id = ?`,
    [role, businessId, memberId],
  );

  return getBusinessMemberById(businessId, memberId);
}

// UPDATE MEMBER STATUS
async function updateMemberStatus(businessId, memberId, status) {
  await pool.execute(
    `UPDATE business_members
         SET status = ?
         WHERE business_id = ?
         AND member_id = ?`,
    [status, businessId, memberId],
  );

  return getBusinessMemberById(businessId, memberId);
}

// GET FIRST ACTIVE SUPPORT-ELIGIBLE MEMBER
async function getFirstAvailableSupportMember(businessId) {
  const [rows] = await pool.execute(
    `SELECT
            member_id,
            business_id,
            user_id,
            role,
            status
         FROM business_members
         WHERE business_id = ?
         AND status = 'active'
         AND role IN ('owner', 'manager', 'support_agent')
         ORDER BY member_id ASC
         LIMIT 1`,
    [businessId],
  );

  return rows[0] || null;
}

// EXPORT FUNCTIONS
module.exports = {
  addBusinessMember,
  getBusinessMemberById,
  getBusinessMembers,
  getBusinessMembership,
  updateMemberRole,
  updateMemberStatus,
  getFirstAvailableSupportMember,
};
