import React from 'react';
import {
  Bell,
  Compass,
  Home,
  LogOut,
  MessageSquare,
  Plus,
  Search,
  User,
} from 'lucide-react';
import { NavTab, UserProfile } from '../types/luxen';
import { CreatorAvatar } from './VisualMedia';

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCompose: () => void;
  onLogout?: () => void;
  unreadMessages: number;
  unreadNotifications: number;
  currentUser: UserProfile;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenCompose,
  onLogout,
  unreadMessages,
  unreadNotifications,
  currentUser,
}) => {
  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadMessages },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadNotifications },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <>
      {/* Mobile Compact Sticky Top Bar (52px height) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] bg-[#060A1C]/80 backdrop-blur-xl border-b border-sky-300/12 px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="font-display text-2xl font-bold tracking-[0.2em] bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#C084FC] bg-clip-text text-transparent whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
        >
          LUXEN
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('discover')}
            aria-label="Search Discover"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#CBD5E1] hover:text-[#38BDF8] hover:bg-sky-400/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onOpenCompose}
            aria-label="Create new post"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-white bg-gradient-to-br from-[#2563EB] via-[#6366F1] to-[#9333EA] shadow-[0_0_16px_rgba(99,102,241,0.45)] hover:brightness-110 active:scale-95 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Plus className="w-5 h-5 stroke-[2.3]" />
          </button>
        </div>
      </header>

      {/* Desktop Left Navigation Rail */}
      <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 sticky top-0 h-screen border-r border-sky-300/12 bg-[#060A1C]/70 backdrop-blur-xl px-5 py-7">
        <div>
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="font-display text-3xl font-bold tracking-[0.24em] bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#C084FC] bg-clip-text text-transparent px-3 mb-8 block text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded"
          >
            LUXEN
          </button>

          <nav aria-label="Primary navigation" className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full min-h-[46px] px-3.5 rounded-xl flex items-center justify-between text-sm font-medium transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
                    isActive
                      ? 'bg-gradient-to-r from-[#38BDF8]/15 via-[#6366F1]/15 to-[#A855F7]/15 text-[#F1F5FF] border border-[#38BDF8]/35 shadow-[0_0_18px_rgba(56,189,248,0.14)]'
                      : 'text-[#8B9BB8] hover:text-[#F1F5FF] hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="flex items-center gap-3.5">
                    <Icon className={`w-5 h-5 ${isActive ? 'text-[#38BDF8]' : 'text-[#64748B]'}`} />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="text-xs font-semibold tabular-nums text-white bg-gradient-to-r from-[#2563EB] to-[#9333EA] px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(147,51,234,0.35)]">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenCompose}
            className="mt-7 w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] via-[#6366F1] to-[#9333EA] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(99,102,241,0.38)] hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Post</span>
          </button>
        </div>

        <div className="w-full p-2.5 rounded-xl luxen-glass flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
          >
            <CreatorAvatar user={currentUser} size="sm" ring="prism" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#F1F5FF] truncate">{currentUser.name}</p>
              <p className="text-xs text-[#8B9BB8] truncate">@{currentUser.handle}</p>
            </div>
          </button>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Log out"
              title="Log out"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#8B9BB8] hover:text-rose-300 hover:bg-rose-500/10 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
