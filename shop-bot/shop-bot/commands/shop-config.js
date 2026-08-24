const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('shop-config')
    .setDescription('إعدادات نظام المتجر والتذاكر (أدمن فقط)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub =>
      sub.setName('staff-role')
        .setDescription('تحديد رول الستاف الذي يقدر يؤكد الطلبات')
        .addRoleOption(o => o.setName('role').setDescription('الرول').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('log-channel')
        .setDescription('تحديد قناة سجل المبيعات')
        .addChannelOption(o => o.setName('channel').setDescription('القناة').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('ticket-category')
        .setDescription('تحديد التصنيف (Category) الذي تُنشأ فيه التذاكر')
        .addChannelOption(o => o.setName('category').setDescription('التصنيف').setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName('view')
        .setDescription('عرض الإعدادات الحالية')
    ),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const config = db.getConfig();

    if (sub === 'staff-role') {
      const role = interaction.options.getRole('role');
      config.staffRoleId = role.id;
      db.saveConfig(config);
      return interaction.reply({ content: `✅ تم تحديد رول الستاف: <@&${role.id}>`, ephemeral: true });
    }

    if (sub === 'log-channel') {
      const channel = interaction.options.getChannel('channel');
      config.logChannelId = channel.id;
      db.saveConfig(config);
      return interaction.reply({ content: `✅ تم تحديد قناة اللوق: <#${channel.id}>`, ephemeral: true });
    }

    if (sub === 'ticket-category') {
      const category = interaction.options.getChannel('category');
      config.ticketCategoryId = category.id;
      db.saveConfig(config);
      return interaction.reply({ content: `✅ تم تحديد تصنيف التذاكر: **${category.name}**`, ephemeral: true });
    }

    if (sub === 'view') {
      return interaction.reply({
        content:
          `**⚙️ إعدادات المتجر الحالية:**\n` +
          `- رول الستاف: ${config.staffRoleId ? `<@&${config.staffRoleId}>` : '❌ غير محدد'}\n` +
          `- قناة اللوق: ${config.logChannelId ? `<#${config.logChannelId}>` : '❌ غير محدد'}\n` +
          `- تصنيف التذاكر: ${config.ticketCategoryId ? `<#${config.ticketCategoryId}>` : '❌ غير محدد'}`,
        ephemeral: true,
      });
    }
  },
};
