# AXChat

> **Owner:** Atharv

A modern real-time chat application built with Next.js 16, Supabase, and Tailwind CSS. AXChat provides Discord-like functionality with servers, channels, direct messages, stories, and more.

## Features

- **Real-time Messaging** - Instant message delivery with Supabase real-time subscriptions
- **Servers & Channels** - Create and join servers with multiple text and voice channels
- **Direct Messages** - Private one-on-one conversations with friends
- **Stories** - Share ephemeral content with your connections
- **Friends System** - Add friends and manage your connections
- **Notifications** - Real-time notification system for new messages and activities
- **Voice Channels** - Voice communication support (coming soon)
- **User Settings** - Customizable user profiles and preferences
- **Dark Mode** - Beautiful dark theme throughout the application
- **Responsive Design** - Works seamlessly on desktop and mobile devices
- **Admin Dashboard** - Full administrative control panel for platform management

## Admin Panel

AXChat includes a powerful admin dashboard for complete platform control:

### Admin Features
- **Dashboard Overview** - Real-time statistics on users, messages, and conversations
- **User Management** - View, search, promote/demote, and delete users
- **Message Center** - Browse, search, and moderate all messages across the platform
- **Conversations Monitor** - View all conversations, members, and message counts
- **Data Export** - Export all data in CSV or JSON format
- **Settings & Danger Zone** - Platform configuration and bulk operations

### Admin Access
Only authorized admin accounts can access the admin panel at `/admin`:
- `anshkumar19zx@gmail.com` (password: `adminisgreat`)
- `admin@gmail.com` (password: `adminisgreat`)

Admin users will see an "Admin Panel" button in the sidebar navigation.

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) with App Router
- **Database & Auth**: [Supabase](https://supabase.com/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **UI Components**: [shadcn/ui](https://ui.shadcn.com/)
- **Icons**: [Lucide React](https://lucide.dev/)
- **Notifications**: [Sonner](https://sonner.emilkowal.ski/)
- **Type Safety**: TypeScript

## Getting Started

### Prerequisites

- Node.js 18+ 
- pnpm (recommended) or npm
- Supabase account

### Environment Variables

Create a `.env.local` file in the root directory:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### Database Setup

Set up the following tables in your Supabase project:

```sql
-- Users table
CREATE TABLE users (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url TEXT,
  status TEXT DEFAULT 'offline',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Servers table
CREATE TABLE servers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  icon_url TEXT,
  owner_id UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Server members table
CREATE TABLE server_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  server_id UUID REFERENCES servers(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  role TEXT DEFAULT 'member',
  joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(server_id, user_id)
);

-- Channels table
CREATE TABLE channels (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  server_id UUID REFERENCES servers(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT DEFAULT 'text',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Messages table
CREATE TABLE messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  channel_id UUID REFERENCES channels(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Notifications table
CREATE TABLE notifications (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  content TEXT NOT NULL,
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### Installation

```bash
# Clone the repository
git clone https://github.com/yourusername/axchat.git
cd axchat

# Install dependencies
pnpm install

# Run the development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the application.

## Project Structure

```
├── app/
│   ├── app/                 # Protected app routes
│   │   ├── channel/        # Channel pages
│   │   ├── dm/             # Direct message pages
│   │   ├── friends/        # Friends management
│   │   ├── notifications/  # Notifications page
│   │   ├── server/         # Server pages
│   │   ├── settings/       # User settings
│   │   ├── stories/        # Stories feature
│   │   └── voice/          # Voice channels
│   ├── auth/               # Authentication routes
│   │   ├── login/          # Login page
│   │   ├── signup/         # Signup page
│   │   └── callback/       # OAuth callback
│   └── layout.tsx          # Root layout
├── components/
│   ├── sidebar.tsx         # Main navigation sidebar
│   ├── theme-provider.tsx  # Theme context provider
│   └── ui/                 # shadcn/ui components
├── lib/
│   ├── auth.ts             # Authentication utilities
│   └── supabase/           # Supabase client configuration
└── public/                 # Static assets
```

## Deployment

### Deploy to Vercel

The easiest way to deploy AXChat is using [Vercel](https://vercel.com):

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yourusername/axchat)

1. Click the "Deploy" button above
2. Connect your GitHub repository
3. Add your environment variables
4. Deploy!

### Manual Deployment

```bash
# Build the application
pnpm build

# Start the production server
pnpm start
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Founder

**ANSH9BOSS** - Creator and Lead Developer

---

Built with ❤️ by ANSH9BOSS
