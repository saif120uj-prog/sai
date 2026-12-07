const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder,
  ChannelType
} = require('discord.js');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

// حط هنا الصور اللي تبيها: كل عنصر له اسم يظهر في القائمة ورابط مباشر للصورة
// ملاحظة: ديسكورد يسمح بحد أقصى 25 اختيار في القائمة الواحدة
const imagesList = [
  {
    name: 'صورة 1',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop'
  },
  {
    name: 'صورة 2',
    url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop'
  },
  {
    name: 'صورة 3',
    url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop'
  },
  {
    name: 'صورة 4',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop'
  }
];

const imageChoices = imagesList.slice(0, 25).map
