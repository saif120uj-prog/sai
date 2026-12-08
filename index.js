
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

// Railway Variables: TOKEN
const TOKEN = process.env.TOKEN || process.env.DISCORD_TOKEN;

if (!TOKEN) {
  console.error("ERROR: Add TOKEN in Railway Variables.");
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const sessions = new Map();

const command = new SlashCommandBuilder()
  .setName("saif")
  .setDescription("Create custom text channels")
  .addIntegerOption(option =>
    option
      .setName("number")
      .setDescription("Number of channels to create")
      .setMinValue(1)
      .setMaxValue(10)
      .setRequired(true)
  );

client.once("ready", async () => {
  console.log(`Logged in as ${client.user.tag}`);

  try {
    const rest = new REST({ version: "10" }).setToken(TOKEN);

    await rest.put(
      Routes.applicationCommands(client.user.id),
      { body: [command.toJSON()] }
    );

    console.log("The /saif command is ready!");
  } catch (error) {
    console.error("Command registration failed:", error);
  }
});

client.on("interactionCreate", async interaction => {
  try {
    if (!interaction.inGuild()) return;

    if (interaction.isChatInputCommand() &&
        interaction.commandName === "saif") {

      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "You need Manage Channels permission.",
          ephemeral: true
        });
      }

      const number = interaction.options.getInteger("number");

      const modal = new ModalBuilder()
        .setCustomId(`saif_names_${number}`)
        .setTitle("Channel Names");

      const input = new TextInputBuilder()
        .setCustomId("names")
        .setLabel("Enter names separated by commas")
        .setPlaceholder("general, chat, games, photos")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      return interaction.showModal(modal);
    }

    if (interaction.isModalSubmit() &&
        interaction.customId.startsWith("saif_names_")) {

      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "You need Manage Channels permission.",
          ephemeral: true
        });
      }

      const number = Number(interaction.customId.split("_").pop());

      const names = interaction.fields
        .getTextInputValue("names")
        .split(/[,\n،]/)
        .map(name => name.trim())
        .filter(Boolean);

      if (names.length !== number) {
        return interaction.reply({
          content: `You selected ${number} channels but entered ${names.length} names.`,
          ephemeral: true
        });
      }

      if (names.some(name => name.length > 100)) {
        return interaction.reply({
          content: "Each channel name must be 100 characters or less.",
          ephemeral: true
        });
      }

      sessions.set(interaction.user.id, {
        guildId: interaction.guildId,
        names
      });

      const menu = new StringSelectMenuBuilder()
        .setCustomId("saif_delete_choice")
        .setPlaceholder("What should happen to old text channels?")
        .addOptions(
          {
            label: "Keep old channels",
            value: "keep"
          },
          {
            label: "Delete old text channels",
            value: "delete"
          }
        );

      return interaction.reply({
        content: "Choose what to do with existing text channels:",
        components: [
          new ActionRowBuilder().addComponents(menu)
        ],
        ephemeral: true
      });
    }

    if (interaction.isStringSelectMenu() &&
        interaction.customId === "saif_delete_choice") {

      if (!interaction.memberPermissions.has(
        PermissionsBitField.Flags.ManageChannels
      )) {
        return interaction.reply({
          content: "You need Manage Channels permission.",
          ephemeral: true
        });
      }

      const session = sessions.get(interaction.user.id);

      if (!session || session.guildId !== interaction.guildId) {
        return interaction.update({
          content: "Session expired. Run /saif again.",
          components: []
        });
      }

      await interaction.update({
        content: "Working... Please wait.",
        components: []
      });

      const guild = interaction.guild;
      const choice = interaction.values[0];

      if (choice === "delete") {
        const channels = await guild.channels.fetch();

        for (const channel of channels.values()) {
          if (channel && channel.type === ChannelType.GuildText) {
            try {
              await channel.delete("Requested through /saif");
            } catch (error) {
              console.error("Delete failed:", channel.name, error.message);
            }
          }
        }
      }

      let created = 0;

      for (const name of session.names) {
        try {
          await guild.channels.create({
            name,
            type: ChannelType.GuildText,
            reason: "Created through /saif"
          });

          created++;
        } catch (error) {
          console.error("Create failed:", name, error.message);
        }
      }

      sessions.delete(interaction.user.id);

      return interaction.editReply({
        content: `Finished! Created ${created} of ${session.names.length} channels.`,
        components: []
      });
    }

  } catch (error) {
    console.error(error);

    const message = "Something went wrong. Check the bot permissions and Railway logs.";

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
