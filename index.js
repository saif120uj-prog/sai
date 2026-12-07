const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  EmbedBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const matchingSets = [
  {
    name: 'طقم هادئ #1',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600',
    banner: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200'
  },
  {
    name: 'طقم ليلي #2',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600',
    banner: 'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200'
  },
  {
    name: 'طقم كلاسيك #3',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600',
    banner: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=1200'
  },
  {
    name: 'طقم غروب #4',
    avatar: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=600',
    banner: 'https://images.unsplash.com/photo-1495616880078-8665c0727988?w=1200'
  },
  {
    name: 'طقم نيون #5',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600',
    banner: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200'
  }
];
