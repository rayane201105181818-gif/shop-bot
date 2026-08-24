const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db');

const STATUS_LABEL = {
  pending: '⏳ بانتظار التأكيد',
  confirmed: '✅ مؤكد',
  cancelled: '❌ ملغي',
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('myorders')
    .setDescription('عرض سجل طلباتك من المتجر'),

  async execute(interaction) {
    const orders = db.getOrders().filter(o => o.userId === interaction.user.id);
    if (orders.length === 0) {
      return interaction.reply({ content: 'لا توجد طلبات مسجلة باسمك.', ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setTitle('📦 طلباتك')
      .setColor(0x2b2d31)
      .setDescription(
        orders
          .slice(-15)
          .reverse()
          .map(o => `**${o.itemName}** — 💰 ${o.price} — ${STATUS_LABEL[o.status] || o.status}`)
          .join('\n')
      );

    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};
