
const {
  SlashCommandBuilder,
  ChannelType
} = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("sendimages")
    .setDescription("Send normal images to a channel")

    .addAttachmentOption(option =>
      option.setName("image1")
        .setDescription("First image")
        .setRequired(true)
    )
    .addAttachmentOption(option =>
      option.setName("image2")
        .setDescription("Second image")
        .setRequired(false)
    )
    .addAttachmentOption(option =>
      option.setName("image3")
        .setDescription("Third image")
        .setRequired(false)
    )
    .addAttachmentOption(option =>
      option.setName("image4")
        .setDescription("Fourth image")
        .setRequired(false)
    )
    .addAttachmentOption(option =>
      option.setName("image5")
        .setDescription("Fifth image")
        .setRequired(false)
    )
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("Choose channel")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });

    try {
      const channel = interaction.options.getChannel("channel");

      const images = [
        "image1",
        "image2",
        "image3",
        "image4",
        "image5"
      ]
        .map(name => interaction.options.getAttachment(name))
        .filter(Boolean);

      if (!images.every(image =>
        image.contentType?.startsWith("image/")
      )) {
        return interaction.editReply("Images only!");
      }

      if (!channel || !channel.isSendable()) {
        return interaction.editReply("Invalid channel!");
      }

      await channel.send({
        files: images.map(image => image.url)
      });

      await interaction.editReply("Images sent successfully!");

    } catch (error) {
      console.error(error);
      await interaction.editReply("Failed to send images!");
    }
  }
};
