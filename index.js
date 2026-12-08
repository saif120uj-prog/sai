
const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ChannelType
} = require("discord.js");

const sharp = require("sharp");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const profiles = new Map();

// Register command
client.once("ready", async () => {
  console.log(`Bot Online: ${client.user.tag}`);

  try {
    const command = new SlashCommandBuilder()
      .setName("profile")
      .setDescription("Create a profile design")

      .addAttachmentOption(option =>
        option.setName("banner")
          .setDescription("Choose banner")
          .setRequired(true)
      )

      .addAttachmentOption(option =>
        option.setName("avatar")
          .setDescription("Choose avatar")
          .setRequired(true)
      )

      .addChannelOption(option =>
        option.setName("channel")
          .setDescription("Choose channel")
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true)
      );

    const commands = await client.application.commands.fetch();
    const oldCommand = commands.find(c => c.name === "profile");

    if (oldCommand) {
      await client.application.commands.edit(
        oldCommand.id,
        command.toJSON()
      );
    } else {
      await client.application.commands.create(command.toJSON());
    }

    console.log("Profile command ready!");

  } catch (error) {
    console.error("Command Error:", error);
  }
});

// Handle interactions
client.on("interactionCreate", async interaction => {

  // PROFILE COMMAND
  if (
    interaction.isChatInputCommand() &&
    interaction.commandName === "profile"
  ) {
    await interaction.deferReply({ ephemeral: true });

    try {
      const banner = interaction.options.getAttachment("banner");
      const avatar = interaction.options.getAttachment("avatar");
      const channel = interaction.options.getChannel("channel");

      if (
        !banner.contentType?.startsWith("image/") ||
        !avatar.contentType?.startsWith("image/")
      ) {
        return interaction.editReply("Images only!");
      }

      if (!channel || !channel.isSendable()) {
        return interaction.editReply("Invalid channel!");
      }

      // Download images
      const [bannerRes, avatarRes] = await Promise.all([
        fetch(banner.url),
        fetch(avatar.url)
      ]);

      if (!bannerRes.ok || !avatarRes.ok) {
        throw new Error("Image download failed");
      }

      const bannerBuffer = Buffer.from(
        await bannerRes.arrayBuffer()
      );

      const avatarBuffer = Buffer.from(
        await avatarRes.arrayBuffer()
      );

      if (
        bannerBuffer.length > 10 * 1024 * 1024 ||
        avatarBuffer.length > 10 * 1024 * 1024
      ) {
        return interaction.editReply("Images must be under 10 MB!");
      }

      // Banner dimensions
      const metadata = await sharp(bannerBuffer).metadata();
      const width = metadata.width;
      const height = metadata.height;

      if (!width || !height) {
        throw new Error("Invalid image dimensions");
      }

      // Avatar size
      const size = Math.round(
        Math.min(width * 0.34, height * 0.5)
      );

      // Circular avatar mask
      const mask = Buffer.from(`
        <svg width="${size}" height="${size}">
          <circle
            cx="${size / 2}"
            cy="${size / 2}"
            r="${size / 2}"
            fill="white"
          />
        </svg>
      `);

      // Create circular avatar
      const circularAvatar = await sharp(avatarBuffer)
        .resize(size, size, { fit: "cover" })
        .composite([
          {
            input: mask,
            blend: "dest-in"
          }
        ])
        .png()
        .toBuffer();

      // Red minus badge
      const badgeSize = Math.round(size * 0.25);

      const redBadge = Buffer.from(`
        <svg width="${badgeSize}" height="${badgeSize}">
          <circle
            cx="${badgeSize / 2}"
            cy="${badgeSize / 2}"
            r="${badgeSize / 2 - 1}"
            fill="#f0444f"
            stroke="#000000"
            stroke-width="3"
          />
          <rect
            x="${badgeSize * 0.23}"
            y="${badgeSize * 0.43}"
            width="${badgeSize * 0.54}"
            height="${badgeSize * 0.14}"
            rx="${badgeSize * 0.07}"
            fill="#000000"
          />
        </svg>
      `);

      // Avatar position
      const left = Math.round(width * 0.06);
      const top = Math.round(height * 0.39);

      const badgeLeft = Math.min(
        left + size - Math.round(badgeSize * 0.75),
        width - badgeSize
      );

      const badgeTop = Math.min(
        top + size - Math.round(badgeSize * 0.75),
        height - badgeSize
      );

      // Combine banner + avatar + red badge
      const combinedImage = await sharp(bannerBuffer)
        .composite([
          {
            input: circularAvatar,
            left,
            top
          },
          {
            input: redBadge,
            left: badgeLeft,
            top: badgeTop
          }
        ])
        .png()
        .toBuffer();

      // Store original images
      const id = interaction.id;

      profiles.set(id, {
        banner: bannerBuffer,
        avatar: avatarBuffer
      });

      // S button
      const button = new ButtonBuilder()
        .setCustomId(`profile_${id}`)
        .setLabel("S")
        .setStyle(ButtonStyle.Secondary);

      const row = new ActionRowBuilder()
        .addComponents(button);

      // Send one combined image
      await channel.send({
        files: [{
          attachment: combinedImage,
          name: "profile.png"
        }],
        components: [row]
      });

      await interaction.editReply("Profile posted successfully!");

    } catch (error) {
      console.error("Profile Error:", error);
      await interaction.editReply("Failed to create profile!");
    }
  }

  // S BUTTON
  if (
    interaction.isButton() &&
    interaction.customId.startsWith("profile_")
  ) {
    await interaction.deferReply({ ephemeral: true });

    const id = interaction.customId.slice(8);
    const data = profiles.get(id);

    if (!data) {
      return interaction.editReply(
        "Images unavailable. Please post again!"
      );
    }

    try {
      const dm = await interaction.user.createDM();

      // Send banner separately
      await dm.send({
        files: [{
          attachment: data.banner,
          name: "banner.png"
        }]
      });

      // Send avatar separately
      await dm.send({
        files: [{
          attachment: data.avatar,
          name: "avatar.png"
        }]
      });

      await interaction.editReply(
        "Both images sent to your DMs!"
      );

    } catch (error) {
      console.error("DM Error:", error);
      await interaction.editReply(
        "Unable to send images. Check your DM settings!"
      );
    }
  }
});

// Login
const token = process.env.TOKEN || process.env.DISCORD_TOKEN;

if (!token) {
  throw new Error("Missing TOKEN in Railway Variables!");
}

client.login(token);
