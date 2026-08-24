const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db');
const { isStaff } = require('../permissions');

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('إدارة الرتب المتوفرة للبيع')
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('إضافة رتبة جديدة للبيع')
        .addStringOption(o => o.setName('name').setDescription('اسم الرتبة (يظهر بالقائمة)').setRequired(true))
        .addNumberOption(o => o.setName('price').setDescription('السعر').setRequired(true))
        .addRoleOption(o => o.setName('role').setDescription('الرول الذي سيُعطى عند التأكيد').setRequired(true))
        .addStringOption(o => o.setName('description').setDescription('وصف مختصر').setRequired(false))
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('حذف رتبة من قائمة البيع')
        .addStringOption(o => o.setName('name').setDescription('اسم الرتبة').setRequired(true).setAutocomplete(true))
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('عرض كل الرتب المعروضة للبيع')
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused();
    const ranks = db.getRanks();
    const filtered = ranks
      .filter(r => r.name.toLowerCase().includes(focused.toLowerCase()))
      .slice(0, 25);
    await interaction.respond(filtered.map(r => ({ name: r.name, value: r.name })));
  },

  async execute(interaction) {
    if (!isStaff(interaction.member)) {
      return interaction.reply({ content: '❌ هذا الأمر خاص بالستاف فقط.', ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();
    const ranks = db.getRanks();

    if (sub === 'add') {
      const name = interaction.options.getString('name');
      const price = interaction.options.getNumber('price');
      const role = interaction.options.getRole('role');
      const description = interaction.options.getString('description') || '';

      if (ranks.some(r => r.name.toLowerCase() === name.toLowerCase())) {
        return interaction.reply({ content: '⚠️ يوجد رتبة بنفس الاسم بالفعل بالقائمة.', ephemeral: true });
      }

      ranks.push({ id: genId(), name, price, roleId: role.id, description });
      db.saveRanks(ranks);

      return interaction.reply({
        content: `✅ تمت إضافة الرتبة **${name}** بسعر **${price}** مرتبطة بالرول <@&${role.id}>.`,
        ephemeral: true,
      });
    }

    if (sub === 'remove') {
      const name = interaction.options.getString('name');
      const idx = ranks.findIndex(r => r.name.toLowerCase() === name.toLowerCase());
      if (idx === -1) return interaction.reply({ content: '❌ لم يتم العثور على الرتبة.', ephemeral: true });
      ranks.splice(idx, 1);
      db.saveRanks(ranks);
      return interaction.reply({ content: `🗑️ تم حذف الرتبة **${name}** من القائمة.`, ephemeral: true });
    }

    if (sub === 'list') {
      if (ranks.length === 0) {
        return interaction.reply({ content: 'لا توجد رتب معروضة للبيع حالياً.', ephemeral: true });
      }
      const embed = new EmbedBuilder()
        .setTitle('👑 قائمة الرتب')
        .setColor(0x2b2d31)
        .setDescription(
          ranks.map(r => `**${r.name}** — 💰 ${r.price} — <@&${r.roleId}>${r.description ? `\n📝 ${r.description}` : ''}`).join('\n\n')
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },
};
