import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  Coins,
  Filter,
  GraduationCap,
  LayoutDashboard,
  ListFilter,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Users,
  WalletCards,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

type Tab = 'marketplace' | 'wallet' | 'sessions' | 'mentor';
type Notice = { type: 'success' | 'error'; message: string } | null;
type Level = 'Beginner' | 'Intermediate' | 'Advanced';
type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';
type EntryType = 'Booking' | 'Refund' | 'Earning';

type Member = {
  id: string;
  name: string;
  initials: string;
  role: string;
  starting_credits: number;
};

type Offer = {
  id: string;
  mentor_id: string;
  title: string;
  category: string;
  level: Level;
  duration_minutes: 30 | 60;
  credit_cost: number;
};

type Slot = {
  id: string;
  offer_id: string;
  starts_at: string;
  ends_at: string;
};

type Booking = {
  id: string;
  offer_id: string;
  slot_id: string;
  learner_id: string;
  mentor_id: string;
  credit_cost: number;
  status: BookingStatus;
  created_at: string;
  cancelled_at: string | null;
};

type LedgerEntry = {
  id: string;
  member_id: string;
  booking_id: string | null;
  entry_type: EntryType;
  amount: number;
  description: string;
  created_at: string;
};

type Rating = {
  id: string;
  booking_id: string;
  offer_id: string;
  learner_id: string;
  rating: number;
};

type NewOfferForm = {
  title: string;
  category: string;
  level: Level;
  duration: '30' | '60';
  cost: string;
};

const tabs: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'marketplace', label: 'Marketplace', icon: LayoutDashboard },
  { id: 'wallet', label: 'Credit wallet', icon: WalletCards },
  { id: 'sessions', label: 'My sessions', icon: CalendarDays },
  { id: 'mentor', label: 'Mentor desk', icon: GraduationCap },
];

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));

const formatDateOnly = (value: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(value));

const formatAmount = (amount: number) => `${amount > 0 ? '+' : ''}${amount}`;

const getInitialsColor = (id: string) => {
  const colors = ['coral', 'sky', 'sage', 'gold'];
  return colors[Math.abs(id.charCodeAt(id.length - 1) - 48) % colors.length];
};

const getErrorMessage = (error: { message?: string } | null) =>
  error?.message?.replace(/^Error:\s*/i, '') || 'Something went wrong. Please try again.';

function App() {
  const [activeTab, setActiveTab] = useState<Tab>('marketplace');
  const [members, setMembers] = useState<Member[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [currentMemberId, setCurrentMemberId] = useState<string>('10000000-0000-4000-8000-000000000001');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<Notice>(null);
  const [dataError, setDataError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All categories');
  const [levelFilter, setLevelFilter] = useState('All levels');
  const [sortBy, setSortBy] = useState('recommended');
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [newOffer, setNewOffer] = useState<NewOfferForm>({
    title: '',
    category: 'Technology',
    level: 'Beginner',
    duration: '60',
    cost: '3',
  });
  const [newSlotInputs, setNewSlotInputs] = useState<string[]>(['']);
  const [ratingChoice, setRatingChoice] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setDataError('');
    const responses = await Promise.all([
      supabase.from('skillswap_members').select('*').order('name'),
      supabase.from('skillswap_offers').select('*').order('created_at'),
      supabase.from('skillswap_slots').select('*').order('starts_at'),
      supabase.from('skillswap_bookings').select('*').order('created_at', { ascending: false }),
      supabase.from('skillswap_ledger').select('*').order('created_at', { ascending: false }),
      supabase.from('skillswap_ratings').select('*').order('created_at', { ascending: false }),
    ]);
    const failedResponse = responses.find((response) => response.error);
    if (failedResponse?.error) {
      setDataError(getErrorMessage(failedResponse.error));
      setLoading(false);
      return;
    }
    const [membersResponse, offersResponse, slotsResponse, bookingsResponse, ledgerResponse, ratingsResponse] = responses;
    setMembers((membersResponse.data ?? []) as Member[]);
    setOffers((offersResponse.data ?? []) as Offer[]);
    setSlots((slotsResponse.data ?? []) as Slot[]);
    setBookings((bookingsResponse.data ?? []) as Booking[]);
    setLedger((ledgerResponse.data ?? []) as LedgerEntry[]);
    setRatings((ratingsResponse.data ?? []) as Rating[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (notice) {
      const timeout = window.setTimeout(() => setNotice(null), 5200);
      return () => window.clearTimeout(timeout);
    }
    return undefined;
  }, [notice]);

  const currentMember = members.find((member) => member.id === currentMemberId) ?? members[0];
  const memberById = useMemo(() => new Map(members.map((member) => [member.id, member])), [members]);
  const offerById = useMemo(() => new Map(offers.map((offer) => [offer.id, offer])), [offers]);
  const slotById = useMemo(() => new Map(slots.map((slot) => [slot.id, slot])), [slots]);
  const ratingByBooking = useMemo(() => new Map(ratings.map((rating) => [rating.booking_id, rating])), [ratings]);

  const balance = useMemo(() => {
    if (!currentMember) return 0;
    return currentMember.starting_credits + ledger
      .filter((entry) => entry.member_id === currentMember.id)
      .reduce((sum, entry) => sum + entry.amount, 0);
  }, [currentMember, ledger]);

  const activeBookings = useMemo(
    () => bookings.filter((booking) => booking.learner_id === currentMember?.id && booking.status === 'Booked'),
    [bookings, currentMember],
  );

  const categories = useMemo(() => ['All categories', ...Array.from(new Set(offers.map((offer) => offer.category)))], [offers]);
  const levels = ['All levels', 'Beginner', 'Intermediate', 'Advanced'];

  const openSlotsForOffer = useCallback((offerId: string) => {
    const bookedSlotIds = new Set(bookings.filter((booking) => booking.status === 'Booked').map((booking) => booking.slot_id));
    return slots
      .filter((slot) => slot.offer_id === offerId && new Date(slot.starts_at).getTime() > Date.now() && !bookedSlotIds.has(slot.id))
      .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  }, [bookings, slots]);

  const averageRatingForOffer = useCallback((offerId: string) => {
    const offerRatings = ratings.filter((rating) => rating.offer_id === offerId);
    if (!offerRatings.length) return null;
    return offerRatings.reduce((sum, rating) => sum + rating.rating, 0) / offerRatings.length;
  }, [ratings]);

  const visibleOffers = useMemo(() => {
    const query = search.trim().toLowerCase();
    const filtered = offers.filter((offer) => {
      const mentorName = memberById.get(offer.mentor_id)?.name.toLowerCase() ?? '';
      const matchesQuery = !query || offer.title.toLowerCase().includes(query) || mentorName.includes(query);
      const matchesCategory = categoryFilter === 'All categories' || offer.category === categoryFilter;
      const matchesLevel = levelFilter === 'All levels' || offer.level === levelFilter;
      return matchesQuery && matchesCategory && matchesLevel;
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'cost-low') return a.credit_cost - b.credit_cost;
      if (sortBy === 'cost-high') return b.credit_cost - a.credit_cost;
      if (sortBy === 'rating') return (averageRatingForOffer(b.id) ?? 0) - (averageRatingForOffer(a.id) ?? 0);
      return openSlotsForOffer(b.id).length - openSlotsForOffer(a.id).length;
    });
  }, [averageRatingForOffer, categoryFilter, levelFilter, memberById, offers, openSlotsForOffer, search, sortBy]);

  const selectedOffer = offers.find((offer) => offer.id === selectedOfferId) ?? null;
  const selectedOfferSlots = selectedOffer ? openSlotsForOffer(selectedOffer.id) : [];
  const memberSessions = useMemo(
    () => bookings
      .filter((booking) => booking.learner_id === currentMember?.id)
      .sort((a, b) => new Date(slotById.get(a.slot_id)?.starts_at ?? 0).getTime() - new Date(slotById.get(b.slot_id)?.starts_at ?? 0).getTime()),
    [bookings, currentMember, slotById],
  );
  const mentorSessions = useMemo(
    () => bookings
      .filter((booking) => booking.mentor_id === currentMember?.id)
      .sort((a, b) => new Date(slotById.get(a.slot_id)?.starts_at ?? 0).getTime() - new Date(slotById.get(b.slot_id)?.starts_at ?? 0).getTime()),
    [bookings, currentMember, slotById],
  );

  const showSuccess = (message: string) => setNotice({ type: 'success', message });
  const showError = (message: string) => setNotice({ type: 'error', message });

  const openOfferModal = (offer: Offer) => {
    setSelectedOfferId(offer.id);
    setSelectedSlotId(openSlotsForOffer(offer.id)[0]?.id ?? '');
  };

  const closeOfferModal = () => {
    setSelectedOfferId(null);
    setSelectedSlotId('');
  };

  const handleBook = async () => {
    if (!selectedOffer || !selectedSlotId || !currentMember) {
      showError('Choose an available time slot before booking.');
      return;
    }
    const { data, error } = await supabase.rpc('skillswap_book_session', {
      p_learner_id: currentMember.id,
      p_offer_id: selectedOffer.id,
      p_slot_id: selectedSlotId,
    });
    if (error) {
      showError(getErrorMessage(error));
      return;
    }
    closeOfferModal();
    await loadData();
    showSuccess(`Booking confirmed. Your ID is ${String(data).slice(0, 8).toUpperCase()}.`);
  };

  const handleCancel = async (booking: Booking) => {
    if (!currentMember) return;
    const { data, error } = await supabase.rpc('skillswap_cancel_session', {
      p_learner_id: currentMember.id,
      p_booking_id: booking.id,
    });
    if (error) {
      showError(getErrorMessage(error));
      return;
    }
    await loadData();
    showSuccess(data > 0 ? `Session cancelled. ${data} credit${data === 1 ? '' : 's'} refunded.` : 'Session cancelled. No credits were refundable for this booking.');
  };

  const handleComplete = async (booking: Booking) => {
    if (!currentMember) return;
    const { data, error } = await supabase.rpc('skillswap_complete_session', {
      p_mentor_id: currentMember.id,
      p_booking_id: booking.id,
    });
    if (error) {
      showError(getErrorMessage(error));
      return;
    }
    await loadData();
    showSuccess(`${data} credit${data === 1 ? '' : 's'} added to your mentor wallet.`);
  };

  const handleRate = async (booking: Booking) => {
    if (!currentMember) return;
    const value = Number(ratingChoice[booking.id]);
    if (!value) {
      showError('Choose a rating from 1 to 5 first.');
      return;
    }
    const { error } = await supabase.rpc('skillswap_rate_session', {
      p_learner_id: currentMember.id,
      p_booking_id: booking.id,
      p_rating: value,
    });
    if (error) {
      showError(getErrorMessage(error));
      return;
    }
    await loadData();
    showSuccess('Thanks for helping the community choose well.');
  };

  const handleCreateOffer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentMember) return;
    const cost = Number(newOffer.cost);
    const duration = Number(newOffer.duration);
    const validSlots = newSlotInputs.filter(Boolean);
    if (!newOffer.title.trim() || !newOffer.category.trim()) {
      showError('Add a title and category for your offer.');
      return;
    }
    if (![30, 60].includes(duration) || cost < 1 || cost > 5 || !Number.isInteger(cost)) {
      showError('Duration must be 30 or 60 minutes and cost must be 1 to 5 credits.');
      return;
    }
    if (!validSlots.length || validSlots.some((value) => new Date(value).getTime() <= Date.now())) {
      showError('Add at least one future time slot.');
      return;
    }
    const { data: offerData, error: offerError } = await supabase
      .from('skillswap_offers')
      .insert({
        mentor_id: currentMember.id,
        title: newOffer.title.trim(),
        category: newOffer.category.trim(),
        level: newOffer.level,
        duration_minutes: duration,
        credit_cost: cost,
      })
      .select()
      .maybeSingle();
    if (offerError || !offerData) {
      showError(getErrorMessage(offerError));
      return;
    }
    const slotRows = validSlots.map((value) => {
      const start = new Date(value);
      return {
        offer_id: offerData.id as string,
        starts_at: start.toISOString(),
        ends_at: new Date(start.getTime() + duration * 60 * 1000).toISOString(),
      };
    });
    const { error: slotsError } = await supabase.from('skillswap_slots').insert(slotRows);
    if (slotsError) {
      showError(getErrorMessage(slotsError));
      return;
    }
    setNewOffer({ title: '', category: 'Technology', level: 'Beginner', duration: '60', cost: '3' });
    setNewSlotInputs(['']);
    await loadData();
    showSuccess('Your offer is live in the marketplace.');
  };

  const addSlotInput = () => setNewSlotInputs((current) => [...current, '']);
  const updateSlotInput = (index: number, value: string) => {
    setNewSlotInputs((current) => current.map((slot, slotIndex) => slotIndex === index ? value : slot));
  };
  const removeSlotInput = (index: number) => {
    setNewSlotInputs((current) => current.length === 1 ? current : current.filter((_, slotIndex) => slotIndex !== index));
  };

  if (loading && !members.length) {
    return (
      <div className="loading-screen">
        <div className="loading-mark"><Sparkles size={20} /></div>
        <p>Loading the skill exchange...</p>
      </div>
    );
  }

  if (dataError) {
    return (
      <div className="loading-screen error-screen">
        <div className="loading-mark"><CircleAlert size={20} /></div>
        <h1>SkillSwap needs a quick connection check</h1>
        <p>{dataError}</p>
        <button className="button button-primary" onClick={() => void loadData()}>Try again</button>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark"><Sparkles size={19} strokeWidth={2.5} /></div>
          <div>
            <div className="brand-name">SkillSwap</div>
            <div className="brand-caption">Peer-powered learning</div>
          </div>
        </div>

        <div className="member-switcher">
          <div className="eyebrow">Demo member</div>
          <div className="member-select-wrap">
            <select value={currentMember?.id ?? ''} onChange={(event) => setCurrentMemberId(event.target.value)} aria-label="Switch demo member">
              {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
            <ChevronDown size={16} />
          </div>
          <div className="member-mini-profile">
            <div className={`avatar avatar-${currentMember ? getInitialsColor(currentMember.id) : 'sky'}`}>{currentMember?.initials}</div>
            <div className="member-mini-copy">
              <strong>{currentMember?.name}</strong>
              <span>{currentMember?.role}</span>
            </div>
          </div>
          <div className="member-balance"><span>Available credits</span><strong>{balance}</strong></div>
        </div>

        <nav className="side-nav" aria-label="Primary navigation">
          <div className="eyebrow nav-eyebrow">Workspace</div>
          {tabs.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${activeTab === id ? 'active' : ''}`} onClick={() => setActiveTab(id)}>
              <Icon size={18} />
              <span>{label}</span>
              {id === 'sessions' && activeBookings.length > 0 && <span className="nav-count">{activeBookings.length}</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="fairness-note"><ShieldCheck size={17} /><span>Every credit is tracked. Every hour is earned.</span></div>
          <div className="roll-number"><span>Assessment demo</span><strong>Roll no. 24CS042</strong></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="mobile-brand"><div className="brand-mark"><Sparkles size={18} /></div><strong>SkillSwap</strong></div>
          <div className="topbar-meta"><span className="live-dot"></span><span>Demo workspace</span><span className="topbar-divider"></span><span>Data persists automatically</span></div>
          <button className="mobile-menu" aria-label="Open navigation"><Menu size={20} /></button>
        </header>

        {notice && (
          <div className={`notice ${notice.type}`} role="status">
            {notice.type === 'success' ? <CheckCircle2 size={18} /> : <CircleAlert size={18} />}
            <span>{notice.message}</span>
            <button onClick={() => setNotice(null)} aria-label="Dismiss message"><X size={16} /></button>
          </div>
        )}

        <div className="content-wrap">
          {activeTab === 'marketplace' && (
            <>
              <section className="page-intro marketplace-intro">
                <div>
                  <div className="section-kicker"><span className="kicker-line"></span> The skill exchange</div>
                  <h1>Learn something useful.<br /><em>Teach something valuable.</em></h1>
                  <p>Trade the things you know for the things you want to learn. No money, no gatekeeping — just time well spent.</p>
                </div>
                <div className="intro-badge"><span>10</span><div><strong>Starting credits</strong><small>for every member</small></div></div>
              </section>

              <section className="stat-strip">
                <div className="stat-item"><div className="stat-icon mint"><Users size={17} /></div><div><span>Community skills</span><strong>{offers.length} offers</strong></div></div>
                <div className="stat-item"><div className="stat-icon sky"><Clock3 size={17} /></div><div><span>Open this week</span><strong>{slots.filter((slot) => new Date(slot.starts_at).getTime() > Date.now() && !bookings.some((booking) => booking.slot_id === slot.id && booking.status === 'Booked')).length} slots</strong></div></div>
                <div className="stat-item"><div className="stat-icon peach"><Coins size={17} /></div><div><span>Your balance</span><strong>{balance} credits</strong></div></div>
                <div className="stat-item stat-item-action"><button className="text-button" onClick={() => setActiveTab('mentor')}>Share a skill <ArrowUpRight size={16} /></button></div>
              </section>

              <section className="section-block">
                <div className="section-heading">
                  <div><div className="section-kicker">Explore the marketplace</div><h2>Find your next unlock</h2></div>
                  <span className="results-count">{visibleOffers.length} of {offers.length} offers</span>
                </div>
                <div className="filter-bar">
                  <div className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search a skill or mentor" aria-label="Search skills or mentors" /></div>
                  <div className="select-field"><Filter size={16} /><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">{categories.map((category) => <option key={category}>{category}</option>)}</select><ChevronDown size={15} /></div>
                  <div className="select-field"><Tag size={16} /><select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)} aria-label="Filter by level">{levels.map((level) => <option key={level}>{level}</option>)}</select><ChevronDown size={15} /></div>
                  <div className="select-field sort-field"><ListFilter size={16} /><select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort offers"><option value="recommended">Sort: Recommended</option><option value="cost-low">Cost: Low to high</option><option value="cost-high">Cost: High to low</option><option value="rating">Rating: Highest first</option></select><ChevronDown size={15} /></div>
                </div>
                {visibleOffers.length ? (
                  <div className="offer-grid">
                    {visibleOffers.map((offer) => {
                      const mentor = memberById.get(offer.mentor_id);
                      const offerSlots = openSlotsForOffer(offer.id);
                      const rating = averageRatingForOffer(offer.id);
                      const isOwn = offer.mentor_id === currentMember?.id;
                      return (
                        <article className="offer-card" key={offer.id}>
                          <div className="offer-card-top"><span className="category-label">{offer.category}</span><span className={`level-pill level-${offer.level.toLowerCase()}`}>{offer.level}</span></div>
                          <h3>{offer.title}</h3>
                          <div className="mentor-line"><div className={`avatar avatar-${mentor ? getInitialsColor(mentor.id) : 'sky'}`}>{mentor?.initials}</div><span>with <strong>{mentor?.name}</strong></span><BadgeCheck size={15} className="verified" /></div>
                          <div className="offer-details"><span><Clock3 size={14} /> {offer.duration_minutes} min</span><span><Coins size={14} /> {offer.credit_cost} credits</span></div>
                          <div className="offer-footer"><div className="rating-line"><Star size={15} fill="currentColor" /><strong>{rating ? rating.toFixed(1) : 'New'}</strong><span>{rating ? 'community rating' : 'be the first to rate'}</span></div><div className={`slot-status ${offerSlots.length ? '' : 'full'}`}>{offerSlots.length ? `${offerSlots.length} open slot${offerSlots.length === 1 ? '' : 's'}` : 'Fully booked'}</div></div>
                          <button className="card-action" onClick={() => openOfferModal(offer)}>{isOwn ? 'View your offer' : offerSlots.length ? 'View available times' : 'View offer'} <ArrowUpRight size={16} /></button>
                        </article>
                      );
                    })}
                  </div>
                ) : <div className="empty-state"><Search size={23} /><h3>No skills match those filters</h3><p>Try a broader search or clear one of the filters.</p></div>}
              </section>
            </>
          )}

          {activeTab === 'wallet' && currentMember && (
            <>
              <section className="page-intro compact-intro"><div><div className="section-kicker"><span className="kicker-line"></span> Your credit wallet</div><h1>Keep every credit <em>honest.</em></h1><p>Your time is the currency here. This ledger shows exactly where every credit came from or went.</p></div><div className="wallet-hero"><Coins size={19} /><span>Available balance</span><strong>{balance}</strong><small>credits</small></div></section>
              <section className="wallet-summary"><div className="wallet-summary-card highlight"><div className="summary-icon"><Coins size={19} /></div><div><span>Current balance</span><strong>{balance} credits</strong><small>10 starting credits + {ledger.filter((entry) => entry.member_id === currentMember.id).length} ledger entries</small></div></div><div className="wallet-summary-card"><ArrowUpRight size={18} className="summary-arrow positive" /><div><span>Earned from teaching</span><strong>{ledger.filter((entry) => entry.member_id === currentMember.id && entry.entry_type === 'Earning').reduce((sum, entry) => sum + entry.amount, 0)} credits</strong><small>Released when sessions complete</small></div></div><div className="wallet-summary-card"><ArrowDownLeft size={18} className="summary-arrow negative" /><div><span>Spent on learning</span><strong>{Math.abs(ledger.filter((entry) => entry.member_id === currentMember.id && entry.entry_type === 'Booking').reduce((sum, entry) => sum + entry.amount, 0))} credits</strong><small>Refunds return here</small></div></div></section>
              <section className="section-block"><div className="section-heading"><div><div className="section-kicker">Your money trail</div><h2>Transaction history</h2></div><span className="ledger-integrity"><ShieldCheck size={15} /> Ledger reconciles</span></div><div className="ledger-card"><div className="ledger-head"><span>Activity</span><span>Type</span><span>Date</span><span>Amount</span></div>{ledger.filter((entry) => entry.member_id === currentMember.id).length ? ledger.filter((entry) => entry.member_id === currentMember.id).map((entry) => <div className="ledger-row" key={entry.id}><div className="ledger-activity"><div className={`ledger-icon ${entry.entry_type.toLowerCase()}`}>{entry.entry_type === 'Booking' ? <ArrowDownLeft size={16} /> : entry.entry_type === 'Refund' ? <ArrowUpRight size={16} /> : <GraduationCap size={16} />}</div><div><strong>{entry.description}</strong><small>{entry.booking_id ? `Booking ${entry.booking_id.slice(0, 8).toUpperCase()}` : 'Account activity'}</small></div></div><span className={`entry-type type-${entry.entry_type.toLowerCase()}`}>{entry.entry_type}</span><span className="ledger-date">{formatDateOnly(entry.created_at)}</span><strong className={`ledger-amount ${entry.amount > 0 ? 'positive' : 'negative'}`}>{formatAmount(entry.amount)}</strong></div>) : <div className="empty-state compact-empty"><WalletCards size={22} /><h3>Your ledger is waiting</h3><p>Book a session or teach a skill to see activity here.</p></div>}</div></section>
            </>
          )}

          {activeTab === 'sessions' && currentMember && (
            <>
              <section className="page-intro compact-intro"><div><div className="section-kicker"><span className="kicker-line"></span> Your learning calendar</div><h1>Make time for <em>good progress.</em></h1><p>Keep track of what you are learning, what is next, and the sessions already under your belt.</p></div><div className="intro-metric"><strong>{activeBookings.length}</strong><span>active booking{activeBookings.length === 1 ? '' : 's'}</span><small>3 maximum at a time</small></div></section>
              <section className="section-block"><div className="section-heading"><div><div className="section-kicker">Learner view</div><h2>My sessions</h2></div><span className="results-count">{memberSessions.length} total</span></div>{memberSessions.length ? <div className="session-list">{memberSessions.map((booking) => { const offer = offerById.get(booking.offer_id); const slot = slotById.get(booking.slot_id); const mentor = memberById.get(booking.mentor_id); const rated = ratingByBooking.get(booking.id); const hoursUntilStart = slot ? (new Date(slot.starts_at).getTime() - Date.now()) / (1000 * 60 * 60) : -1; const isPast = hoursUntilStart <= 0; const hasFullRefund = hoursUntilStart >= 2; return <article className="session-card" key={booking.id}><div className="session-date"><strong>{slot ? new Date(slot.starts_at).getDate() : '--'}</strong><span>{slot ? formatDateOnly(slot.starts_at).split(' ')[0] : '—'}</span></div><div className="session-main"><div className="session-title-line"><div><span className="category-label">{offer?.category}</span><h3>{offer?.title}</h3></div><span className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status}</span></div><div className="session-meta"><span><CalendarDays size={14} /> {slot ? formatDateTime(slot.starts_at) : 'Time unavailable'}</span><span><Users size={14} /> Mentor: {mentor?.name}</span><span><Coins size={14} /> {booking.credit_cost} credits</span></div><div className="session-id">Booking ID <strong>{booking.id.slice(0, 8).toUpperCase()}</strong></div></div><div className="session-actions">{booking.status === 'Booked' && <button className="button button-quiet danger-text" onClick={() => void handleCancel(booking)}>{isPast ? (hasFullRefund ? 'Cancel · full refund' : 'Cancel · 50% rule') : 'Cancel booking'}</button>}{booking.status === 'Completed' && !rated && <div className="rating-control"><select value={ratingChoice[booking.id] ?? ''} onChange={(event) => setRatingChoice((current) => ({ ...current, [booking.id]: event.target.value }))} aria-label={`Rating for ${offer?.title}`}><option value="">Rate session</option>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}</select><button className="button button-primary small-button" onClick={() => void handleRate(booking)}>Send</button></div>}{booking.status === 'Completed' && rated && <span className="rated-note"><Star size={14} fill="currentColor" /> Rated {rated.rating}/5</span>}</div></article>; })}</div> : <div className="empty-state"><CalendarDays size={23} /><h3>No learning sessions yet</h3><p>Explore the marketplace and book a time that fits your week.</p><button className="button button-primary" onClick={() => setActiveTab('marketplace')}>Browse skills <ArrowUpRight size={16} /></button></div>}</section>
            </>
          )}

          {activeTab === 'mentor' && currentMember && (
            <>
              <section className="page-intro compact-intro"><div><div className="section-kicker"><span className="kicker-line"></span> Your teaching studio</div><h1>Share what you know. <em>Earn time back.</em></h1><p>Publish an offer, open a few times, and get paid in credits when the session is complete.</p></div><div className="intro-metric"><strong>{offers.filter((offer) => offer.mentor_id === currentMember.id).length}</strong><span>active offer{offers.filter((offer) => offer.mentor_id === currentMember.id).length === 1 ? '' : 's'}</span><small>Your skills in the marketplace</small></div></section>
              <div className="mentor-layout"><section className="create-card"><div className="card-heading"><div className="card-heading-icon"><Plus size={18} /></div><div><div className="section-kicker">Create something new</div><h2>Publish an offer</h2><p>Make it specific, welcoming, and easy to book.</p></div></div><form onSubmit={handleCreateOffer}><label>What can you teach?<input value={newOffer.title} onChange={(event) => setNewOffer((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Build your first personal website" /></label><div className="form-grid"><label>Category<input value={newOffer.category} onChange={(event) => setNewOffer((current) => ({ ...current, category: event.target.value }))} placeholder="Technology" /></label><label>Level<select value={newOffer.level} onChange={(event) => setNewOffer((current) => ({ ...current, level: event.target.value as Level }))}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label></div><div className="form-grid"><label>Duration<select value={newOffer.duration} onChange={(event) => setNewOffer((current) => ({ ...current, duration: event.target.value as '30' | '60' }))}><option value="30">30 minutes</option><option value="60">60 minutes</option></select></label><label>Credit cost<input type="number" min="1" max="5" value={newOffer.cost} onChange={(event) => setNewOffer((current) => ({ ...current, cost: event.target.value }))} /></label></div><div className="slot-input-heading"><label>Available times <small>At least one is required</small></label><button type="button" className="text-button" onClick={addSlotInput}><Plus size={15} /> Add another</button></div><div className="slot-inputs">{newSlotInputs.map((slot, index) => <div className="date-input-row" key={`${index}-${slot}`}><CalendarDays size={16} /><input type="datetime-local" value={slot} onChange={(event) => updateSlotInput(index, event.target.value)} aria-label={`Available time ${index + 1}`} />{newSlotInputs.length > 1 && <button type="button" onClick={() => removeSlotInput(index)} aria-label="Remove time slot"><X size={15} /></button>}</div>)}</div><button className="button button-primary full-width" type="submit">Publish offer <ArrowUpRight size={16} /></button></form></section><section className="mentor-bookings"><div className="section-heading"><div><div className="section-kicker">Mentor view</div><h2>Upcoming & recent bookings</h2></div><span className="results-count">{mentorSessions.length} total</span></div>{mentorSessions.length ? <div className="mentor-session-list">{mentorSessions.map((booking) => { const offer = offerById.get(booking.offer_id); const slot = slotById.get(booking.slot_id); const learner = memberById.get(booking.learner_id); const canComplete = booking.status === 'Booked' && !!slot && new Date(slot.starts_at).getTime() <= Date.now(); return <article className="mentor-session-card" key={booking.id}><div className="mentor-session-top"><span className="category-label">{offer?.category}</span><span className={`status-pill status-${booking.status.toLowerCase()}`}>{booking.status}</span></div><h3>{offer?.title}</h3><div className="mentor-session-meta"><span><CalendarDays size={14} /> {slot ? formatDateTime(slot.starts_at) : 'Time unavailable'}</span><span><Users size={14} /> Learner: {learner?.name}</span></div><div className="mentor-session-bottom"><strong>{booking.credit_cost} credits on completion</strong>{booking.status === 'Booked' ? <button className="button button-primary small-button" disabled={!canComplete} onClick={() => void handleComplete(booking)}>{canComplete ? <><Check size={15} /> Mark completed</> : <><Clock3 size={15} /> Not started</>}</button> : booking.status === 'Completed' ? <span className="earned-note"><CheckCircle2 size={14} /> Earned</span> : <span className="cancelled-note">Slot released</span>}</div></article>; })}</div> : <div className="empty-state compact-empty"><BookOpen size={22} /><h3>Your teaching desk is quiet</h3><p>Create your first offer to start earning time credits.</p></div>}</section></div>
            </>
          )}
        </div>
      </main>

      {selectedOffer && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) closeOfferModal(); }}><section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="booking-title"><button className="modal-close" onClick={closeOfferModal} aria-label="Close booking dialog"><X size={18} /></button><div className="modal-kicker"><span className="category-label">{selectedOffer.category}</span><span className={`level-pill level-${selectedOffer.level.toLowerCase()}`}>{selectedOffer.level}</span></div><h2 id="booking-title">{selectedOffer.title}</h2><div className="modal-mentor"><div className={`avatar avatar-${getInitialsColor(selectedOffer.mentor_id)}`}>{memberById.get(selectedOffer.mentor_id)?.initials}</div><div><span>Hosted by</span><strong>{memberById.get(selectedOffer.mentor_id)?.name}</strong></div><span className="modal-cost"><Coins size={16} /> {selectedOffer.credit_cost} credits</span></div>{selectedOffer.mentor_id === currentMember?.id ? <div className="modal-blocked"><ShieldCheck size={21} /><div><strong>This is your own offer</strong><p>Choose another mentor to book a session. You can edit this offer from the Mentor Desk.</p></div></div> : selectedOfferSlots.length ? <><div className="slot-picker-heading"><div><strong>Choose a time</strong><span>{selectedOfferSlots.length} open slots over the next 7 days</span></div><span className="duration-note"><Clock3 size={14} /> {selectedOffer.duration_minutes} min</span></div><div className="slot-picker">{selectedOfferSlots.map((slot) => <label className={`slot-option ${selectedSlotId === slot.id ? 'selected' : ''}`} key={slot.id}><input type="radio" name="selected-slot" checked={selectedSlotId === slot.id} onChange={() => setSelectedSlotId(slot.id)} /><span className="slot-option-date">{formatDateOnly(slot.starts_at)}</span><span className="slot-option-time">{new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(slot.starts_at))}</span><Check size={16} /></label>)}</div><div className="modal-summary"><span>Your balance after booking</span><strong>{balance - selectedOffer.credit_cost} credits</strong></div><button className="button button-primary full-width" onClick={() => void handleBook()}>Confirm booking <ArrowUpRight size={16} /></button></> : <div className="modal-blocked"><Clock3 size={21} /><div><strong>Fully booked right now</strong><p>There are no future times left for this offer. Check back later or explore another skill.</p></div></div>}<p className="modal-footnote"><ShieldCheck size={14} /> Credits are held now and released to the mentor only after completion.</p></section></div>}
    </div>
  );
}

export default App;
