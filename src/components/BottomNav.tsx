import React from 'react';
import { Bell, Compass, Home, MessageSquare, User } from 'lucide-react';
import { NavTab } from '../types/luxen';

interface BottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  unreadMessages: number;
  unreadNotifications: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelectTab,
  unreadMessages,
  unreadNotifications,
}) => {
  const tabs: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'discover', label: 'Discover', icon: Compass },
    { id: 'messages', label: 'Messages', icon: MessageSquare, badge: unreadMessages },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: unreadNotifications },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#060A1C]/85 backdrop-blur-xl border-t border-sky-300/12 pb-safe"
    >
      <div className="grid grid-cols-5 items-center h-[60px] max-w-lg mx-auto px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className="relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center rounded-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            >
              <div className="relative">
                <Icon
                  className={`w-[21px] h-[21px] transition-colors ${
                    isActive
                      ? 'text-[#38BDF8] drop-shadow-[0_0_8px_rgba(56,189,248,0.5)]'
                      : 'text-[#64748B]'
                  }`}
                />
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-gradient-to-r from-[#2563EB] to-[#9333EA] text-white text-[10px] font-bold tabular-nums flex items-center justify-center shadow-[0_0_10px_rgba(147,51,234,0.45)]">
                    {tab.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] font-medium tracking-tight mt-1 whitespace-nowrap ${
                  isActive ? 'text-[#7DD3FC]' : 'text-[#64748B]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
