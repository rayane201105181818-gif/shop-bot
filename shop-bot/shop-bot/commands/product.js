const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../db');
const { isStaff } = require('../permissions');

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('product')
    .setDescription('إدارة منتجات المتجر')
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('إضافة منتج جديد')
        .addStringOption(o => o.setName('name').setDescription('اسم المنتج').setRequired(true))
        .addNumberOption(o => o.setName('price').setDescription('السعر').setRequired(true))
        .addIntegerOption(o => o.setName('stock').setDescription('الكمية المتوفرة (اتركه فارغ = غير محدود)').setRequired(false))
        .addStringOption(o => o.setName('description').setDescription('وصف مختصر للمنتج').setRequired(false))
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('حذف منتج')
        .addStringOption(o => o.setName('name').setDescription('اسم المنتج').setRequired(true).setAutocomplete(true))
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('عرض كل المنتجات')
    )
    .addSubcommand(sub =>
      sub.setName('stock')
        .setDescription('تعديل كمية مخزون منتج')
        .addStringOption(o => o.setName('name').setDescription('اسم المنتج').setRequired(true).setAutocomplete(true))
        .addIntegerOption(o => o.setName('stock').setDescription('الكمية الجديدة (-1 = غير محدود)').setRequired(true))
    ),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused();
    const products = db.getProducts();
    const filtered = products
      .filter(p => p.name.toLowerCase().includes(focused.toLowerCase()))
      .slice(0, 25);
    await interaction.respond(filtered.map(p => ({ name: p.name, value: p.name })));
  },

  async execute(interaction) {
    if (!isStaff(interaction.member)) {
      return interaction.reply({ content: '❌ هذا الأمر خاص بالستاف فقط.', ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();
    const products = db.getProducts();

    if (sub === 'add') {
      const name = interaction.options.getString('name');
      const price = interaction.options.getNumber('price');
      const stock = interaction.options.getInteger('stock');
      const description = interaction.options.getString('description') || '';

      if (products.some(p => p.name.toLowerCase() === name.toLowerCase())) {
        return interaction.reply({ content: '⚠️ يوجد منتج بنفس الاسم بالفعل.', ephemeral: true });
      }

      products.push({
        id: genId(),
        name,
        price,
        description,
        stock: stock === null || stock === undefined ? -1 : stock, // -1 = غير محدود
      });
      db.saveProducts(products);

      return interaction.reply({
        content: `✅ تمت إضافة المنتج **${name}** بسعر **${price}**${stock !== null && stock !== undefined ? ` وكمية **${stock}**` : ' (غير محدود)'}.`,
        ephemeral: true,
      });
    }

    if (sub === 'remove') {
      const name = interaction.options.getString('name');
      const idx = products.findIndex(p => p.name.toLowerCase() === name.toLowerCase());
      if (idx === -1) return interaction.reply({ content: '❌ لم يتم العثور على المنتج.', ephemeral: true });
      products.splice(idx, 1);
      db.saveProducts(products);
      return interaction.reply({ content: `🗑️ تم حذف المنتج **${name}**.`, ephemeral: true });
    }

    if (sub === 'list') {
      if (products.length === 0) {
        return interaction.reply({ content: 'لا توجد منتجات مضافة حالياً.', ephemeral: true });
      }
      const embed = new EmbedBuilder()
        .setTitle('🛒 قائمة المنتجات')
        .setColor(0x2b2d31)
        .setDescription(
          products.map(p =>
            `**${p.name}** — 💰 ${p.price}\n📦 المخزون: ${p.stock === -1 ? 'غير محدود' : p.stock}${p.description ? `\n📝 ${p.description}` : ''}`
          ).join('\n\n')
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (sub === 'stock') {
      const name = interaction.options.getString('name');
      const newStock = interaction.options.getInteger('stock');
      const product = products.find(p => p.name.toLowerCase() === name.toLowerCase());
      if (!product) return interaction.reply({ content: '❌ لم يتم العثور على المنتج.', ephemeral: true });
      product.stock = newStock;
      db.saveProducts(products);
      return interaction.reply({
        content: `✅ تم تحديث مخزون **${name}** إلى ${newStock === -1 ? 'غير محدود' : newStock}.`,
        ephemeral: true,
      });
    }
  },
};
