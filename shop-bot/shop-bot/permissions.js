const { PermissionFlagsBits } = require('discord.js');
const db = require('./db');

/**
 * يتحقق إذا العضو ستاف (يملك رول الستاف المحدد بالإعدادات) أو أدمن بالسيرفر
 */
function isStaff(member) {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  const config = db.getConfig();
  if (config.staffRoleId && member.roles.cache.has(config.staffRoleId)) return true;
  return false;
}

module.exports = { isStaff };
