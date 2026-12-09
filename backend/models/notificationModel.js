const { pool } = require("../config/db");

// CREATE NOTIFICATION
async function createNotification(notificationData) {
  const {
    business_id,
    member_id,
    conversation_id,
    notification_type,
    title,
    message,
  } = notificationData;

  const [result] = await pool.execute(
    `INSERT INTO notifications (
            business_id,
            member_id,
            conversation_id,
            notification_type,
            title,
            message
        )
        VALUES (?, ?, ?, ?, ?, ?)`,
    [
      business_id,
      member_id,
      conversation_id || null,
      notification_type,
      title,
      message,
    ],
  );

  return getNotificationById(business_id, member_id, result.insertId);
}

// GET NOTIFICATION BY ID
async function getNotificationById(businessId, memberId, notificationId) {
  const [rows] = await pool.execute(
    `SELECT *
         FROM notifications
         WHERE business_id = ?
         AND member_id = ?
         AND notification_id = ?
         LIMIT 1`,
    [businessId, memberId, notificationId],
  );

  return rows[0] || null;
}

// GET MEMBER NOTIFICATIONS
async function getMemberNotifications(
  businessId,
  memberId,
  limit = 20,
  offset = 0,
) {
  const [rows] = await pool.execute(
    `SELECT
            notification_id,
            business_id,
            member_id,
            conversation_id,
            notification_type,
            title,
            message,
            is_read,
            created_at
         FROM notifications
         WHERE business_id = ?
         AND member_id = ?
         ORDER BY created_at DESC
         LIMIT ? OFFSET ?`,
    [businessId, memberId, Number(limit), Number(offset)],
  );

  return rows;
}

// COUNT UNREAD NOTIFICATIONS
async function countUnreadNotifications(businessId, memberId) {
  const [rows] = await pool.execute(
    `SELECT COUNT(*) AS unread_count
         FROM notifications
         WHERE business_id = ?
         AND member_id = ?
         AND is_read = FALSE`,
    [businessId, memberId],
  );

  return Number(rows[0].unread_count);
}

// MARK NOTIFICATION AS READ
async function markNotificationAsRead(businessId, memberId, notificationId) {
  await pool.execute(
    `UPDATE notifications
         SET is_read = TRUE
         WHERE business_id = ?
         AND member_id = ?
         AND notification_id = ?`,
    [businessId, memberId, notificationId],
  );

  return getNotificationById(businessId, memberId, notificationId);
}

// MARK ALL NOTIFICATIONS AS READ
async function markAllNotificationsAsRead(businessId, memberId) {
  const [result] = await pool.execute(
    `UPDATE notifications
         SET is_read = TRUE
         WHERE business_id = ?
         AND member_id = ?
         AND is_read = FALSE`,
    [businessId, memberId],
  );

  return result.affectedRows;
}

// DELETE NOTIFICATION
async function deleteNotification(businessId, memberId, notificationId) {
  const [result] = await pool.execute(
    `DELETE FROM notifications
         WHERE business_id = ?
         AND member_id = ?
         AND notification_id = ?`,
    [businessId, memberId, notificationId],
  );

  return result.affectedRows > 0;
}

module.exports = {
  createNotification,
  getNotificationById,
  getMemberNotifications,
  countUnreadNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
};
