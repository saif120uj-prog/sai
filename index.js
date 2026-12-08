
const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  PermissionsBitField,
  ChannelType,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  StringSelectMenuBuilder
} = require("discord.js");

const TOKEN = process.env.TOKEN;

if (!TOKEN) {
  console.error("Missing TOKEN in Railway Variables");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const sessions = new Map();

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

const command = new SlashCommandBuilder()
  .setName("saif")
  .setDescription("إنشاء رومات جديدة")
  .addIntegerOption(option =>
    option
      .setName("number")
      .setDescription("عدد الرومات")
      .setMinValue(1)
      .setMaxValue(100)
      .setRequired(true)
  );

client.once("ready", async () => {
  console.log(`Bot online: ${client.user.tag}`);

  try {
    const rest = new REST({ version: "10" }).setToken(TOKEN);

    await rest.put(
      Routes.applicationCommands(client.user.id),
      { body: [command.toJSON()] }
    );

    console.log("/saif command registered");
  } catch (error) {
    console.error(error);
  }
});

client.on("interactionCreate", async interaction => {
  try {
    if (!interaction.inGuild()) return;

    if (
      interaction.isChatInputCommand() &&
      interaction.commandName === "saif"
    ) {
      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "❌ تحتاج صلاحية إدارة القنوات.",
          ephemeral: true
        });
      }

      const number = interaction.options.getInteger("number");

      const modal = new ModalBuilder()
        .setCustomId(`saif_form_${number}`)
        .setTitle("إعداد الرومات");

      const nameInput = new TextInputBuilder()
        .setCustomId("room_name")
        .setLabel("اسم جميع الرومات")
        .setPlaceholder("مثال: saif")
        .setStyle(TextInputStyle.Short)
        .setMaxLength(100)
        .setRequired(true);

      const messageInput = new TextInputBuilder()
        .setCustomId("room_message")
        .setLabel("الرسالة داخل كل روم")
        .setPlaceholder("اكتب الرسالة هنا")
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(2000)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nameInput),
        new ActionRowBuilder().addComponents(messageInput)
      );

      return interaction.showModal(modal);
    }

    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("saif_form_")
    ) {
      const number = Number(
        interaction.customId.split("_").pop()
      );

      const roomName = interaction.fields
        .getTextInputValue("room_name")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "-");

      const roomMessage = interaction.fields
        .getTextInputValue("room_message");

      sessions.set(interaction.user.id, {
        guildId: interaction.guildId,
        number,
        roomName,
        roomMessage
      });

      const menu = new StringSelectMenuBuilder()
        .setCustomId("saif_old_rooms")
        .setPlaceholder("اختر التعامل مع الرومات القديمة")
        .addOptions(
          {
            label: "الاحتفاظ بالرومات القديمة",
            value: "keep"
          },
          {
            label: "حذف الرومات النصية القديمة",
            value: "delete"
          }
        );

      return interaction.reply({
        content: "وش تبي تسوي بالرومات القديمة؟",
        components: [
          new ActionRowBuilder().addComponents(menu)
        ],
        ephemeral: true
      });
    }

    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "saif_old_rooms"
    ) {
      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "❌ تحتاج صلاحية إدارة القنوات.",
          ephemeral: true
        });
      }

      const session = sessions.get(interaction.user.id);

      if (!session || session.guildId !== interaction.guildId) {
        return interaction.update({
          content: "انتهت الجلسة، استخدم /saif من جديد.",
          components: []
        });
      }

      await interaction.update({
        content: "⏳ جاري التنفيذ، انتظر...",
        components: []
      });

      const guild = interaction.guild;
      let deleted = 0;
      let created = 0;
      let sent = 0;
      let failed = 0;

      // حذف الرومات النصية القديمة بالتتابع
      if (interaction.values[0] === "delete") {
        const channels = await guild.channels.fetch();

        for (const channel of channels.values()) {
          if (
            channel &&
            channel.type === ChannelType.GuildText
          ) {
            try {
              await channel.delete("Requested through /saif");
              deleted++;
              await sleep(1200);
            } catch (error) {
              failed++;
              console.error("Delete error:", error.message);
            }
          }
        }
      }

      // إنشاء الرومات الجديدة وإرسال الرسالة
      for (let i = 0; i < session.number; i++) {
        try {
          const channel = await guild.channels.create({
            name: session.roomName,
            type: ChannelType.GuildText,
            reason: "Created through /saif"
          });

          created++;

          try {
            await channel.send({
              content: session.roomMessage,
              allowedMentions: {
                parse: ["users", "roles"],
                repliedUser: false
              }
            });
            sent++;
          } catch (error) {
            failed++;
            console.error("Message error:", error.message);
          }

          await sleep(1200);

        } catch (error) {
          failed++;
          console.error("Create error:", error.message);
        }
      }

      sessions.delete(interaction.user.id);

      return interaction.editReply({
        content:
          `✅ انتهى التنفيذ!\n` +
          `🗑️ المحذوف: ${deleted}\n` +
          `📁 المنشأ: ${created}\n` +
          `💬 الرسائل المرسلة: ${sent}\n` +
          `⚠️ العمليات الفاشلة: ${failed}`
      });
    }

  } catch (error) {
    console.error(error);

    const message = "حدث خطأ، تحقق من صلاحيات البوت.";

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: message,
        ephemeral: true
      }).catch(() => {});
    } else {
      await interaction.reply({
        content: message,
        ephemeral: true
      }).catch(() => {});
    }
  }
});

client.login(TOKEN);
