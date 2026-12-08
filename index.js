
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
  console.error("خطأ: أضف TOKEN في Railway Variables");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const sessions = new Map();

const command = new SlashCommandBuilder()
  .setName("saif")
  .setDescription("إنشاء رومات بنفس الاسم وإرسال رسالة داخلها")
  .addIntegerOption(option =>
    option
      .setName("number")
      .setDescription("عدد الرومات")
      .setMinValue(1)
      .setMaxValue(100)
      .setRequired(true)
  );

client.once("ready", async () => {
  console.log(`تم تشغيل البوت: ${client.user.tag}`);

  try {
    const rest = new REST({ version: "10" }).setToken(TOKEN);

    await rest.put(
      Routes.applicationCommands(client.user.id),
      { body: [command.toJSON()] }
    );

    console.log("تم تسجيل أمر /saif");
  } catch (error) {
    console.error("خطأ تسجيل الأمر:", error);
  }
});

client.on("interactionCreate", async interaction => {
  try {
    if (!interaction.inGuild()) return;

    // تشغيل الأمر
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
        .setPlaceholder("اكتب الرسالة التي تريد إرسالها")
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(2000)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nameInput),
        new ActionRowBuilder().addComponents(messageInput)
      );

      return interaction.showModal(modal);
    }

    // استقبال الاسم والرسالة
    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("saif_form_")
    ) {
      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "❌ تحتاج صلاحية إدارة القنوات.",
          ephemeral: true
        });
      }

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
        .setPlaceholder("اختر ماذا تريد للرومات القديمة")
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
        content: "هل تريد الاحتفاظ بالرومات القديمة أو حذفها؟",
        components: [
          new ActionRowBuilder().addComponents(menu)
        ],
        ephemeral: true
      });
    }

    // تنفيذ الاختيار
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
          content: "انتهت الجلسة. استخدم /saif من جديد.",
          components: []
        });
      }

      await interaction.update({
        content: "⏳ جاري تنفيذ العملية...",
        components: []
      });

      const guild = interaction.guild;
      let deleted = 0;
      let created = 0;
      let sent = 0;

      // حذف الرومات النصية القديمة عند الاختيار
      if (interaction.values[0] === "delete") {
        const channels = await guild.channels.fetch();

        for (const channel of channels.values()) {
          if (
            channel &&
            channel.type === ChannelType.GuildText
          ) {
            try {
              await channel.delete("طلب عبر أمر saif");
              deleted++;
            } catch (error) {
              console.error("تعذر حذف روم:", error.message);
            }
          }
        }
      }

      // إنشاء الرومات وإرسال الرسالة
      for (let i = 0; i < session.number; i++) {
        try {
          const channel = await guild.channels.create({
            name: session.roomName,
            type: ChannelType.GuildText,
            reason: "إنشاء عبر أمر saif"
          });

          created++;

          try {
            await channel.send({
              content: session.roomMessage,
              allowedMentions: { parse: [] }
            });
            sent++;
          } catch (error) {
            console.error("تعذر إرسال الرسالة:", error.message);
          }

        } catch (error) {
          console.error("تعذر إنشاء روم:", error.message);
        }
      }

      sessions.delete(interaction.user.id);

      return interaction.editReply({
        content:
          `✅ انتهت العملية!\n` +
          `🗑️ الرومات المحذوفة: ${deleted}\n` +
          `📁 الرومات الجديدة: ${created}\n` +
          `💬 الرسائل المرسلة: ${sent}`
      });
    }

  } catch (error) {
    console.error("خطأ:", error);

    const message = "❌ حدث خطأ، تأكد من صلاحيات البوت.";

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
