const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags
} = require('discord.js');
const { createCanvas, loadImage } = require('canvas');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

async function buildProfileCard(bannerSource, avatarSource) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // الخلفية السوداء الكاملة
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  // البنر العلوي
  const bannerImg = await loadImage(bannerSource);
  ctx.drawImage(bannerImg, 0, 0, width, 340);

  // القسم السفلي الأسود
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 340, width, 180);

  // الأفاتار الدائري مع إطار الفاصل الأسود
  const avatarRadius = 92;
  const avatarCenterX = 155;
  const avatarCenterY = 335;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, avatarRadius + 8, 0, Math.PI * 2);
  ctx.fillStyle = '#060608';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, avatarRadius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const avatarImg = await loadImage(avatarSource);
  ctx.drawImage(
    avatarImg,
    avatarCenterX - avatarRadius,
    avatarCenterY - avatarRadius,
    avatarRadius * 2,
    avatarRadius * 2
  );
  ctx.restore();

  // شارة عدم الإزعاج الحمراء أسفل يمين الأفاتار
  const badgeX = avatarCenterX + 62;
  const badgeY = avatarCenterY + 62;

  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#060608';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#ed4245';
  ctx.fill();

  ctx.fillStyle = '#060608';
  ctx.fillRect(badgeX - 10, badgeY - 3, 20, 6);

