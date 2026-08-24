require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
  Client,
  GatewayIntentBits,
  Collection,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  PermissionFlagsBits,
  ChannelType,
} = require('discord.js');

const db = require('./db');
const { isStaff } = require('./permissions');

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

// ===== تحميل الأوامر =====
client.commands = new Collection();
const commandsPath = path.join(__dirname, 'commands');
for (const file of fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

function genOrderId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ===== جاهزية البوت =====
client.once('ready', () => {
  console.log(`✅ تم تسجيل الدخول باسم ${client.user.tag}`);
});

client.on('interactionCreate', async (interaction) => {
  try {
    // ---- أوامر السلاش ----
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      return command.execute(interaction);
    }

    // ---- الإكمال التلقائي (autocomplete) ----
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (command?.autocomplete) return command.autocomplete(interaction);
      return;
    }

    // ---- الأزرار ----
    if (interaction.isButton()) {
      const { customId } = interaction;

      if (customId === 'open_ticket') return handleOpenTicket(interaction);
      if (customId === 'buy_product') return handleBuyMenu(interaction, 'product');
      if (customId === 'buy_rank') return handleBuyMenu(interaction, 'rank');
      if (customId === 'close_ticket') return handleCloseTicket(interaction);
      if (customId.startsWith('confirm_order_')) return handleConfirmOrder(interaction);
      if (customId.startsWith('staff_confirm_')) return handleStaffConfirm(interaction);
      if (customId.startsWith('staff_cancel_')) return handleStaffCancel(interaction);
      return;
    }

    // ---- القوائم المنسدلة ----
    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === 'select_product') return handleSelect(interaction, 'product');
      if (interaction.customId === 'select_rank') return handleSelect(interaction, 'rank');
      return;
    }
  } catch (err) {
    console.error(err);
    const payload = { content: '⚠️ حدث خطأ غير متوقع، حاول مرة أخرى.', ephemeral: true };
    if (interaction.deferred || interaction.replied) {
      interaction.followUp(payload).catch(() => {});
    } else {
      interaction.reply(payload).catch(() => {});
    }
  }
});

// ===================== فتح تذكرة =====================
async function handleOpenTicket(interaction) {
  const config = db.getConfig();
  const openTickets = db.getOpenTickets();

  // منع فتح أكثر من تذكرة لنفس العضو
  const existingChannelId = openTickets[interaction.user.id];
  if (existingChannelId && interaction.guild.channels.cache.has(existingChannelId)) {
    return interaction.reply({
      content: `${config.buyerAlreadyOpenMessage}\nتذكرتك الحالية: <#${existingChannelId}>`,
      ephemeral: true,
    });
  }

  if (!config.ticketCategoryId) {
    return interaction.reply({
      content: '❌ لم يتم إعداد تصنيف التذاكر بعد. اطلب من الأدمن استخدام `/shop-config ticket-category`.',
      ephemeral: true,
    });
  }

  await interaction.deferReply({ ephemeral: true });

  const overwrites = [
    { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    {
      id: interaction.user.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
    },
    {
      id: client.user.id,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels],
    },
  ];
  if (config.staffRoleId) {
    overwrites.push({
      id: config.staffRoleId,
      allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
    });
  }

  const channel = await interaction.guild.channels.create({
    name: `ticket-${interaction.user.username}`.slice(0, 90),
    type: ChannelType.GuildText,
    parent: config.ticketCategoryId,
    permissionOverwrites: overwrites,
  });

  openTickets[interaction.user.id] = channel.id;
  db.saveOpenTickets(openTickets);

  const welcomeEmbed = new EmbedBuilder()
    .setTitle('👋 أهلاً بك في تذكرتك')
    .setColor(0x5865f2)
    .setDescription(
      `مرحباً <@${interaction.user.id}>!\n\n` +
      '**خطوات الشراء:**\n' +
      '1️⃣ اختر نوع طلبك بالأسفل (منتج أو رتبة)\n' +
      '2️⃣ اختر العنصر من القائمة المنسدلة\n' +
      '3️⃣ اضغط تأكيد الطلب\n' +
      '4️⃣ أرسل إثبات الدفع هنا بالتذكرة\n' +
      '5️⃣ انتظر تأكيد الستاف — الرتبة/المنتج يتم تسليمه فور التأكيد ✅'
    );

  const buyRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('buy_product').setLabel('🛒 شراء منتج').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('buy_rank').setLabel('👑 شراء رتبة').setStyle(ButtonStyle.Primary)
  );
  const closeRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('close_ticket').setLabel('🔒 إغلاق التذكرة').setStyle(ButtonStyle.Danger)
  );

  await channel.send({ content: `<@${interaction.user.id}>`, embeds: [welcomeEmbed], components: [buyRow, closeRow] });
  await interaction.editReply({ content: `✅ تم فتح تذكرتك: <#${channel.id}>` });
}

// ===================== عرض قائمة الشراء =====================
async function handleBuyMenu(interaction, type) {
  const items = type === 'product' ? db.getProducts() : db.getRanks();

  if (items.length === 0) {
    return interaction.reply({
      content: type === 'product' ? 'لا توجد منتجات متوفرة حالياً.' : 'لا توجد رتب متوفرة للبيع حالياً.',
      ephemeral: true,
    });
  }

  const availableItems = type === 'product' ? items.filter(p => p.stock !== 0) : items;
  if (availableItems.length === 0) {
    return interaction.reply({ content: 'كل المنتجات نفذت من المخزون حالياً 😔', ephemeral: true });
  }

  const menu = new StringSelectMenuBuilder()
    .setCustomId(type === 'product' ? 'select_product' : 'select_rank')
    .setPlaceholder(type === 'product' ? 'اختر منتج...' : 'اختر رتبة...')
    .addOptions(
      availableItems.slice(0, 25).map(it => ({
        label: `${it.name} — ${it.price}`,
        description: (it.description || '').slice(0, 90) || undefined,
        value: it.id,
      }))
    );

  const row = new ActionRowBuilder().addComponents(menu);
  return interaction.reply({
    content: type === 'product' ? '🛒 اختر المنتج الذي تريده:' : '👑 اختر الرتبة التي تريدها:',
    components: [row],
    ephemeral: true,
  });
}

// ===================== اختيار عنصر من القائمة =====================
async function handleSelect(interaction, type) {
  const id = interaction.values[0];
  const items = type === 'product' ? db.getProducts() : db.getRanks();
  const item = items.find(i => i.id === id);

  if (!item) {
    return interaction.update({ content: '❌ هذا العنصر لم يعد متوفراً.', components: [] });
  }

  const embed = new EmbedBuilder()
    .setTitle(type === 'product' ? '🛒 تأكيد المنتج' : '👑 تأكيد الرتبة')
    .setColor(0xf1c40f)
    .addFields(
      { name: 'الاسم', value: item.name, inline: true },
      { name: 'السعر', value: `${item.price}`, inline: true }
    );
  if (item.description) embed.addFields({ name: 'الوصف', value: item.description });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`confirm_order_${type}_${item.id}`)
      .setLabel('✅ تأكيد الطلب')
      .setStyle(ButtonStyle.Success)
  );

  return interaction.update({ content: '', embeds: [embed], components: [row] });
}

// ===================== تأكيد الطلب من الزبون =====================
async function handleConfirmOrder(interaction) {
  const parts = interaction.customId.split('_'); // confirm_order_<type>_<id>
  const type = parts[2];
  const itemId = parts.slice(3).join('_');

  const items = type === 'product' ? db.getProducts() : db.getRanks();
  const item = items.find(i => i.id === itemId);

  if (!item) {
    return interaction.update({ content: '❌ هذا العنصر لم يعد متوفراً.', embeds: [], components: [] });
  }

  const orderId = genOrderId();
  const orders = db.getOrders();
  orders.push({
    orderId,
    userId: interaction.user.id,
    itemType: type,
    itemId: item.id,
    itemName: item.name,
    price: item.price,
    channelId: interaction.channelId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  });
  db.saveOrders(orders);

  await interaction.update({
    content: '✅ تم إرسال طلبك للستاف. الرجاء إرسال إثبات الدفع هنا بالتذكرة وانتظار التأكيد.',
    embeds: [],
    components: [],
  });

  const config = db.getConfig();
  const staffMention = config.staffRoleId ? `<@&${config.staffRoleId}>` : '';

  const orderEmbed = new EmbedBuilder()
    .setTitle('📥 طلب جديد بانتظار التأكيد')
    .setColor(0xe67e22)
    .addFields(
      { name: 'الزبون', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'النوع', value: type === 'product' ? 'منتج' : 'رتبة', inline: true },
      { name: 'العنصر', value: item.name, inline: true },
      { name: 'السعر', value: `${item.price}`, inline: true }
    )
    .setFooter({ text: `Order ID: ${orderId}` });

  const staffRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`staff_confirm_${orderId}`).setLabel('✅ تأكيد الدفع').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`staff_cancel_${orderId}`).setLabel('❌ إلغاء الطلب').setStyle(ButtonStyle.Danger)
  );

  await interaction.channel.send({ content: staffMention, embeds: [orderEmbed], components: [staffRow] });
}

// ===================== تأكيد الستاف =====================
async function handleStaffConfirm(interaction) {
  if (!isStaff(interaction.member)) {
    return interaction.reply({ content: '❌ هذا الزر مخصص للستاف فقط.', ephemeral: true });
  }

  const orderId = interaction.customId.replace('staff_confirm_', '');
  const orders = db.getOrders();
  const order = orders.find(o => o.orderId === orderId);

  if (!order) return interaction.reply({ content: '❌ لم يتم العثور على الطلب.', ephemeral: true });
  if (order.status !== 'pending') {
    return interaction.reply({ content: `⚠️ هذا الطلب تمت معالجته بالفعل (${order.status}).`, ephemeral: true });
  }

  const member = await interaction.guild.members.fetch(order.userId).catch(() => null);
  if (!member) {
    return interaction.reply({ content: '❌ لم يتم العثور على العضو بالسيرفر (ربما غادر).', ephemeral: true });
  }

  if (order.itemType === 'rank') {
    const ranks = db.getRanks();
    const rank = ranks.find(r => r.id === order.itemId);
    if (rank) {
      await member.roles.add(rank.roleId).catch(() => null);
    }
  } else {
    const products = db.getProducts();
    const product = products.find(p => p.id === order.itemId);
    if (product && product.stock !== -1) {
      product.stock = Math.max(0, product.stock - 1);
      db.saveProducts(products);
    }
  }

  order.status = 'confirmed';
  order.confirmedBy = interaction.user.id;
  order.confirmedAt = new Date().toISOString();
  db.saveOrders(orders);

  const confirmedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
    .setColor(0x2ecc71)
    .setTitle('✅ تم تأكيد الطلب وتسليمه');

  await interaction.update({ embeds: [confirmedEmbed], components: [] });

  await interaction.channel.send(`✅ تم تسليم **${order.itemName}** لـ <@${order.userId}> بنجاح. شكراً لشرائك 🎉`);

  member.send(`✅ تم تأكيد طلبك **${order.itemName}** وتسليمه بنجاح. شكراً لك!`).catch(() => {});

  // تسجيل في قناة اللوق
  const config = db.getConfig();
  if (config.logChannelId) {
    const logChannel = interaction.guild.channels.cache.get(config.logChannelId);
    if (logChannel) {
      const logEmbed = new EmbedBuilder()
        .setTitle('🧾 عملية بيع مؤكدة')
        .setColor(0x2ecc71)
        .addFields(
          { name: 'الزبون', value: `<@${order.userId}>`, inline: true },
          { name: 'العنصر', value: order.itemName, inline: true },
          { name: 'السعر', value: `${order.price}`, inline: true },
          { name: 'أكّده', value: `<@${interaction.user.id}>`, inline: true }
        )
        .setTimestamp();
      logChannel.send({ embeds: [logEmbed] }).catch(() => {});
    }
  }
}

// ===================== إلغاء الستاف =====================
async function handleStaffCancel(interaction) {
  if (!isStaff(interaction.member)) {
    return interaction.reply({ content: '❌ هذا الزر مخصص للستاف فقط.', ephemeral: true });
  }

  const orderId = interaction.customId.replace('staff_cancel_', '');
  const orders = db.getOrders();
  const order = orders.find(o => o.orderId === orderId);

  if (!order) return interaction.reply({ content: '❌ لم يتم العثور على الطلب.', ephemeral: true });
  if (order.status !== 'pending') {
    return interaction.reply({ content: `⚠️ هذا الطلب تمت معالجته بالفعل (${order.status}).`, ephemeral: true });
  }

  order.status = 'cancelled';
  order.cancelledBy = interaction.user.id;
  db.saveOrders(orders);

  const cancelledEmbed = EmbedBuilder.from(interaction.message.embeds[0])
    .setColor(0xe74c3c)
    .setTitle('❌ تم إلغاء الطلب');

  await interaction.update({ embeds: [cancelledEmbed], components: [] });
  await interaction.channel.send(`❌ تم إلغاء طلب <@${order.userId}> من قبل الستاف.`);
}

// ===================== إغلاق التذكرة =====================
async function handleCloseTicket(interaction) {
  const openTickets = db.getOpenTickets();
  const ownerId = Object.keys(openTickets).find(uid => openTickets[uid] === interaction.channelId);

  const allowed = isStaff(interaction.member) || interaction.user.id === ownerId;
  if (!allowed) {
    return interaction.reply({ content: '❌ لا تملك صلاحية إغلاق هذه التذكرة.', ephemeral: true });
  }

  await interaction.reply({ content: '🔒 سيتم إغلاق التذكرة خلال 5 ثواني...' });

  if (ownerId) {
    delete openTickets[ownerId];
    db.saveOpenTickets(openTickets);
  }

  setTimeout(() => {
    interaction.channel.delete().catch(() => {});
  }, 5000);
}

client.login(process.env.TOKEN);
