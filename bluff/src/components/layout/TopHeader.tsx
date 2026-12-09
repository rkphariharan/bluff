import { Activity, MessageSquareText, User } from 'lucide-react';

interface TopHeaderProps {
  userName: string | null;
  onOpenProfile: () => void;
  onGoHome: () => void;
  onOpenHealthKeeper: () => void;
  onOpenReviewer: () => void;
}

export function TopHeader({ userName, onOpenProfile, onGoHome, onOpenHealthKeeper, onOpenReviewer }: TopHeaderProps) {
  return (
    <header className="w-full max-w-6xl mx-auto flex items-center justify-between gap-6 px-6 pt-5 pb-3">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          onGoHome();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        className="flex items-center gap-3 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF00] rounded-lg"
      >
        <img
          src="/assets/aistudio/bluff_logo.png"
          alt="BLUFF logo"
          className="w-9 h-9 rounded-lg object-cover border border-[#00FF00]/30 shrink-0 bg-black"
        />
        <span
          className="text-2xl font-bold tracking-wider text-[#00FF00]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          BLUFF
        </span>
      </a>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenHealthKeeper}
          aria-label="Daily Habits"
          title="Daily Habits"
          className="h-10 w-10 rounded-full border border-[#00FF00]/35 bg-[#060905] text-slate-200 hover:text-[#00FF00] hover:bg-[#0d1508] hover:border-[#00FF00]/75 transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF00]"
        >
          <Activity className="w-4 h-4 text-[#00FF00]" />
        </button>
        <button
          type="button"
          onClick={onOpenReviewer}
          aria-label="BluffScore"
          title="BluffScore - Rate products"
          className="h-10 w-10 rounded-full border border-[#00FF00]/35 bg-[#060905] text-slate-200 hover:text-[#00FF00] hover:bg-[#0d1508] hover:border-[#00FF00]/75 transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF00]"
        >
          <MessageSquareText className="w-4 h-4 text-[#00FF00]" />
        </button>
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={userName ? `Profile for ${userName}` : 'Sign in or view profile'}
          className="h-10 px-3.5 min-w-[44px] rounded-full border border-[#00FF00]/35 bg-[#060905] text-slate-200 hover:text-[#00FF00] hover:bg-[#0d1508] hover:border-[#00FF00]/75 transition-colors flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00FF00]"
        >
          <User className="w-4 h-4 text-[#00FF00]" />
          {userName && <span className="hidden sm:inline">{userName}</span>}
        </button>
      </div>
    </header>
  );
}
