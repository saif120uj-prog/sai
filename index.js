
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
  console.error("خطأ: أضف TOKEN في متغيرات Railway");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const sessions = new Map();

const command = new SlashCommandBuilder()
  .setName("saif")
  .setDescription("إنشاء رومات جديدة بأسماء تختارها")
  .addIntegerOption(option =>
    option
      .setName("العدد")
      .setDescription("كم روم تبي تنشئ؟")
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

    console.log("تم تسجيل أمر /saif بنجاح");
  } catch (error) {
    console.error("خطأ تسجيل الأمر:", error);
  }
});

client.on("interactionCreate", async interaction => {
  try {
    if (!interaction.inGuild()) return;

    // أمر إنشاء الرومات
    if (
      interaction.isChatInputCommand() &&
      interaction.commandName === "saif"
    ) {
      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "❌ تحتاج صلاحية إدارة القنوات لاستخدام الأمر.",
          ephemeral: true
        });
      }

      const number = interaction.options.getInteger("العدد");

      const modal = new ModalBuilder()
        .setCustomId(`saif_names_${number}`)
        .setTitle("أسماء الرومات");

      const input = new TextInputBuilder()
        .setCustomId("names")
        .setLabel("اكتب أسماء الرومات وافصل بينها بفواصل")
        .setPlaceholder("عام، شات، صور، ألعاب")
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(4000)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      return interaction.showModal(modal);
    }

    // استقبال أسماء الرومات
    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("saif_names_")
    ) {
      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "❌ ليس لديك صلاحية إدارة القنوات.",
          ephemeral: true
        });
      }

      const number = Number(
        interaction.customId.split("_").pop()
      );

      const names = interaction.fields
        .getTextInputValue("names")
        .split(/[,\n،]/)
        .map(name => name.trim())
        .filter(Boolean);

      if (names.length !== number) {
        return interaction.reply({
          content: `❌ طلبت ${number} روم، لكن كتبت ${names.length} اسم. اكتب العدد الصحيح.`,
          ephemeral: true
        });
      }

      if (names.some(name => name.length > 100)) {
        return interaction.reply({
          content: "❌ اسم الروم يجب ألا يتجاوز 100 حرف.",
          ephemeral: true
        });
      }

      sessions.set(interaction.user.id, {
        guildId: interaction.guildId,
        names
      });

      const menu = new StringSelectMenuBuilder()
        .setCustomId("saif_delete_choice")
        .setPlaceholder("اختر ماذا تريد للرومات القديمة")
        .addOptions(
          {
            label: "حذف الرومات النصية القديمة",
            value: "delete",
            description: "حذف الرومات النصية الحالية مباشرة"
          },
          {
            label: "الاحتفاظ بالرومات القديمة",
            value: "keep",
            description: "إنشاء الرومات الجديدة دون حذف القديم"
          }
        );

      return interaction.reply({
        content: "📌 هل تريد حذف الرومات النصية القديمة؟",
        components: [
          new ActionRowBuilder().addComponents(menu)
        ],
        ephemeral: true
      });
    }

    // تنفيذ الاختيار
    if (
      interaction.isStringSelectMenu() &&
      interaction.customId === "saif_delete_choice"
    ) {
      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "❌ ليس لديك صلاحية إدارة القنوات.",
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

      await interaction.deferUpdate();

      const guild = interaction.guild;
      const choice = interaction.values[0];

      let deleted = 0;
      let created = 0;

      // حذف الرومات النصية القديمة
      if (choice === "delete") {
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
              console.error(
                "تعذر حذف روم:",
                channel.name,
                error.message
              );
            }
          }
        }
      }

      // إنشاء الرومات الجديدة
      for (const name of session.names) {
        try {
          await guild.channels.create({
            name: name,
            type: ChannelType.GuildText,
            reason: "إنشاء عبر أمر saif"
          });

          created++;
        } catch (error) {
          console.error(
            "تعذر إنشاء روم:",
            name,
            error.message
          );
        }
      }

      sessions.delete(interaction.user.id);

      return interaction.editReply({
        content:
          `✅ انتهى التنفيذ!\n` +
          `🗑️ الرومات المحذوفة: ${deleted}\n` +
          `📁 الرومات الجديدة: ${created} من ${session.names.length}`,
        components: []
      });
    }

  } catch (error) {
    console.error("حدث خطأ:", error);

    const message = "❌ حدث خطأ. تأكد من صلاحيات البوت.";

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
