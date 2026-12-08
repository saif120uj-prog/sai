
const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
} = require("discord.js");

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

const command = new SlashCommandBuilder()
  .setName("saif")
  .setDescription("إنشاء رومات بأسماء تختارها")
  .addIntegerOption(option =>
    option
      .setName("number")
      .setDescription("عدد الرومات")
      .setMinValue(1)
      .setMaxValue(100)
      .setRequired(true)
  );

const rest = new REST({ version: "10" }).setToken(TOKEN);

async function registerCommand() {
  await rest.put(
    Routes.applicationCommands(CLIENT_ID),
    { body: [command.toJSON()] }
  );
  console.log("تم تسجيل أمر /saif");
}

client.once("ready", () => {
  console.log(`Bot online: ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isChatInputCommand() &&
        interaction.commandName === "saif") {

      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "ما عندك صلاحية إدارة الرومات.",
          ephemeral: true
        });
      }

      const number = interaction.options.getInteger("number");

      const modal = new ModalBuilder()
        .setCustomId(`saif_names_${number}`)
        .setTitle("أسماء الرومات");

      const namesInput = new TextInputBuilder()
        .setCustomId("names")
        .setLabel(`اكتب ${number} اسم، وافصل بينها بفاصلة`)
        .setStyle(TextInputStyle.Paragraph)
        .setPlaceholder("عام، شات، صور، ألعاب")
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(namesInput)
      );

      return interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() &&
        interaction.customId.startsWith("saif_names_")) {

      const number = Number(interaction.customId.split("_").pop());
      const names = interaction.fields
        .getTextInputValue("names")
        .split(/[،,]/)
        .map(name => name.trim())
        .filter(Boolean);

      if (names.length !== number) {
        return interaction.reply({
          content: `طلبت ${number} روم، لكن كتبت ${names.length} اسم. أعد المحاولة واكتب العدد الصحيح.`,
          ephemeral: true
        });
      }

      if (names.some(name => name.length > 100)) {
        return interaction.reply({
          content: "كل اسم لازم يكون 100 حرف أو أقل.",
          ephemeral: true
        });
      }

      const menu = new StringSelectMenuBuilder()
        .setCustomId(`saif_delete_${number}`)
        .setPlaceholder("هل تريد حذف الرومات النصية القديمة؟")
        .addOptions(
          {
            label: "حذف الرومات النصية القديمة",
            value: "yes",
            description: "يحذف الرومات النصية الحالية مباشرة"
          },
          {
            label: "الاحتفاظ بالرومات القديمة",
            value: "no",
            description: "ينشئ الرومات الجديدة بدون حذف القديم"
          }
        );

      const row = new ActionRowBuilder().addComponents(menu);

      // حفظ الأسماء مؤقتاً في بيانات الجلسة
      sessions.set(interaction.user.id, {
        guildId: interaction.guildId,
        names
      });

      return interaction.reply({
        content: "اختر وش تبي أسوي بالرومات القديمة:",
        components: [row],
        ephemeral: true
      });
    }

    if (interaction.isStringSelectMenu() &&
        interaction.customId.startsWith("saif_delete_")) {

      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "ما عندك صلاحية إدارة الرومات.",
          ephemeral: true
        });
      }

      const session = sessions.get(interaction.user.id);

      if (!session || session.guildId !== interaction.guildId) {
        return interaction.reply({
          content: "انتهت الجلسة. استخدم /saif من جديد.",
          ephemeral: true
        });
      }

      await interaction.update({
        content: "جاري تنفيذ طلبك...",
        components: []
      });

      const guild = interaction.guild;
      const choice = interaction.values[0];

      if (choice === "yes") {
        const textChannels = guild.channels.cache.filter(
          channel => channel.type === 0
        );

        for (const channel of textChannels.values()) {
          try {
            await channel.delete("طلب حذف الرومات عبر أمر saif");
          } catch (error) {
            console.error(`تعذر حذف ${channel.name}:`, error.message);
          }
        }
      }

      let created = 0;

      for (const name of session.names) {
        try {
          await guild.channels.create({
            name: name,
            type: 0,
            reason: "إنشاء رومات عبر أمر saif"
          });
          created++;
        } catch (error) {
          console.error(`تعذر إنشاء ${name}:`, error.message);
        }
      }

      sessions.delete(interaction.user.id);

      return interaction.editReply({
        content: `انتهيت! تم إنشاء ${created} من أصل ${session.names.length} روم.`,
        components: []
      });
    }
  } catch (error) {
    console.error(error);

    const message = "صار خطأ أثناء تنفيذ الأمر. تأكد من صلاحيات البوت.";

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

const sessions = new Map();

if (!TOKEN || !CLIENT_ID) {
  console.error("أضف TOKEN و CLIENT_ID في Environment Variables");
  process.exit(1);
}

registerCommand()
  .then(() => client.login(TOKEN))
  .catch(console.error);
