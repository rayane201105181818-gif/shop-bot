const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup-shop')
    .setDescription('نشر لوحة المتجر (زر فتح تذكرة شراء) في هذه القناة')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle('🛍️ متجر السيرفر')
      .setColor(0x5865f2)
      .setDescription(
        'اضغط الزر بالأسفل لفتح تذكرة شراء خاصة بك.\n\n' +
        'داخل التذكرة تقدر تختار:\n' +
        '🛒 **شراء منتج** — منتجات متنوعة\n' +
        '👑 **شراء رتبة** — رتب السيرفر\n\n' +
        'بعد اختيار طلبك وتأكيده، أرسل إثبات الدفع داخل التذكرة وانتظر تأكيد الستاف.'
      )
      .setFooter({ text: 'يُغلق النظام أي تذكرة مفتوحة مسبقاً تلقائياً لكل عضو.' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('open_ticket')
        .setLabel('🎫 فتح تذكرة شراء')
        .setStyle(ButtonStyle.Success)
    );

    await interaction.channel.send({ embeds: [embed], components: [row] });
    await interaction.reply({ content: '✅ تم نشر لوحة المتجر.', ephemeral: true });
  },
};
