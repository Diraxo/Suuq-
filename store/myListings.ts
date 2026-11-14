import { create } from 'zustand';
import { AppState } from 'react-native';
import { RealtimeChannel } from '@supabase/supabase-js';
import { Listing, ListingStatus, Seller } from '@/types';
import { PriceDrop } from '@/data/listingsRepository';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/auth';
import { isRealListingId } from '@/data/validation';
import { conditionApplies } from '@/data/sellRules';
import { getSellerStats, profileToSeller } from '@/lib/sellerStats';
import { deleteR2Assets } from '@/lib/r2';
import { useListingsStore } from '@/store/listings';
import i18n from '@/lib/i18n';
import { discountFromRow, type DiscountDuration } from '@/lib/discount';

export type ListingRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: string | null;
  subcategory: string | null;
  condition: string | null;
  price: number | string;
  currency: string;
  city: string | null;
  region: string | null;
  images: string[] | null;
  image_public_ids: string[] | null;
  /** Thumbhash per photo (migration 0073). Absent until applied. */
  image_hashes?: string[] | null;
  negotiable: boolean;
  views: number;
  favorites_count: number;
  attributes: Record<string, string> | null;
  features: string[] | null;
  seller_notes: string[] | null;
  status: ListingStatus;
  created_at: string;
  updated_at: string;
  sold_at: string | null;
  /** Most recent genuine price decrease (migration 0038). */
  last_price_drop_at?: string | null;
  last_price_drop_from?: number | string | null;
  /** Seller-set discount (migration 0080). */
  discount_original_price?: number | string | null;
  discount_started_at?: string | null;
  discount_ends_at?: string | null;
  discount_permanent?: boolean | null;
  discount_note?: string | null;
  /** Staff-granted boost end (migration 0038); a boost is live while this is in the future. */
  boosted_until?: string | null;
  /** 'personal' | 'business' (migration 0068). Absent until applied, which means personal. */
  seller_presentation?: string | null;
};

// PostgREST answers PGRST204 ("column not found in the schema cache") when a write names a column the database does not have yet.
function isMissingHashColumn(error: { code?: string; message?: string }): boolean {
  return error.code === 'PGRST204' || /image_hashes/.test(error.message ?? '');
}

export function rowToListing(row: ListingRow, seller: Seller): Listing {
  const discount = discountFromRow(row);
  return {
    id: row.id,
    title: row.title,
    currency: row.currency,
    negotiable: row.negotiable,
    condition: (row.condition as Listing['condition']) ?? 'used',
    category: row.category ?? '',
    subcategory: row.subcategory ?? undefined,
    city: row.city ?? '',
    region: row.region ?? '',
    images: row.images ?? [],
    imagePublicIds: row.image_public_ids?.length ? row.image_public_ids : undefined,
    imageHashes: row.image_hashes?.length ? row.image_hashes : undefined,
    description: row.description ?? '',
    postedAt: '',
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
    soldAt: row.sold_at ? new Date(row.sold_at).getTime() : undefined,
    status: row.status,
    // Phone is a profile-level concept, not per-listing — `seller` already
    // carries it from profileToSeller(profile), so it's used as-is here.
    seller,
    views: row.views,
    favoritesCount: row.favorites_count,
    attributes: row.attributes ?? undefined,
    features: row.features?.length ? row.features : undefined,
    sellerNotes: row.seller_notes?.length ? row.seller_notes : undefined,
    // Home, category, city and profile feeds carry the boost date too, so the Boosted badge shows everywhere, not only in Search.
    boosted: row.boosted_until ? new Date(row.boosted_until).getTime() > Date.now() : undefined,
    ...discount,
  };
}

export function listingToRow(listing: Listing, userId: string) {
  return {
    // Only a real client-generated uuid is sent (mobile publish); legacy/placeholder ids are left to the database default.
    ...(isRealListingId(listing.id) ? { id: listing.id } : {}),
    user_id: userId,
    title: listing.title,
    description: listing.description,
    category: listing.category,
    subcategory: listing.subcategory ?? null,
    // The column is nullable: a house for rent, a job, food or an animal has no item condition to store.
    condition: conditionApplies(listing.category, listing.subcategory) ? listing.condition : null,
    price: listing.price,
    currency: listing.currency,
    city: listing.city,
    region: listing.region,
    images: listing.images,
    image_public_ids: listing.imagePublicIds ?? [],
    // Only sent when there are hashes, so a listing without them keeps publishing before migration 0073 is applied.
    ...(listing.imageHashes?.length ? { image_hashes: listing.imageHashes } : {}),
    negotiable: listing.negotiable,
    attributes: listing.attributes ?? {},
    features: listing.features ?? [],
    seller_notes: listing.sellerNotes ?? [],
    status: listing.status,
    // Only sent when business, so personal listings keep publishing before migration 0068 is applied.
    ...(listing.seller.presentedAs === 'business' ? { seller_presentation: 'business' } : {}),
  };
}

type MyListingsState = {
  listings: Listing[];
  priceDrops: PriceDrop[];
  hasHydrated: boolean;
  lastError: string | null;
  load: () => Promise<void>;
  addListing: (listing: Listing) => Promise<Listing | null>;
  updateListing: (id: string, patch: Partial<Listing>) => Promise<boolean>;
  markSold: (id: string) => Promise<boolean>;
  removeListing: (id: string) => Promise<boolean>;
  /** Starts a seller discount (database function, migration 0080). On failure, `message` is the database's explanation. */
  setDiscount: (id: string, newPrice: number, days: DiscountDuration, note?: string, replace?: boolean) => Promise<{ ok: true; endsAt?: number } | { ok: false; message: string }>;
  /** Ends the running discount early; the price goes back to the original. */
  endDiscount: (id: string) => Promise<boolean>;
  reset: () => void;
};

export const useMyListingsStore = create<MyListingsState>((set, get) => ({
  listings: [],
  priceDrops: [],
  hasHydrated: false,
  lastError: null,

  load: async () => {
    const { session, profile } = useAuthStore.getState();
    if (!session || !profile) {
      set({ listings: [], priceDrops: [], hasHydrated: true });
      return;
    }

    // Writes the original price back for the owner's discounts that have ended (migration 0080). Best effort: it does not
    // exist before 0080 is applied, and an ended discount already shows its original price without it (discountFromRow).
    await supabase.rpc('settle_my_expired_discounts').then(() => undefined, () => undefined);

    const [{ data: rows }, stats] = await Promise.all([
      supabase.from('listings').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }),
      getSellerStats(session.user.id),
    ]);
    const listings = (rows ?? []).map((row) => rowToListing(row as ListingRow, profileToSeller(profile, stats, (row as ListingRow).seller_presentation)));

    const listingIds = listings.map((l) => l.id);
    const { data: dropRows } =
      listingIds.length > 0
        ? await supabase.from('price_drops').select('*').in('listing_id', listingIds).order('created_at', { ascending: false })
        : { data: [] as any[] };
    const priceDrops: PriceDrop[] = (dropRows ?? []).map((d: any) => ({
      listingId: d.listing_id,
      oldPrice: Number(d.old_price),
      newPrice: Number(d.new_price),
      droppedAt: new Date(d.created_at).toLocaleDateString(),
    }));

    set({ listings, priceDrops, hasHydrated: true });
  },

  addListing: async (listing) => {
    const { session, profile } = useAuthStore.getState();
    if (!session || !profile) {
      if (__DEV__) console.error('[publish] insert listing row: FAILED — no active session/profile');
      set({ lastError: i18n.t('myListings.notSignedIn') });
      return null;
    }
    if (__DEV__) console.log('[publish] insert listing row: inserting');
    // A stable id makes publish retry-safe: if the first attempt committed but
    // its response was lost, the retry upserts the same row. RLS still limits
    // the update half to the caller's own rows (users can update their own listings).
    const row = listingToRow(listing, session.user.id);
    const write = (r: typeof row) => ('id' in r ? supabase.from('listings').upsert(r, { onConflict: 'id' }) : supabase.from('listings').insert(r)).select('*').single();
    let { data, error } = await write(row);
    if (error && 'image_hashes' in row && isMissingHashColumn(error)) {
      // Migration 0073 is not applied yet: publish without the blur hashes rather than fail.
      const { image_hashes: _omit, ...withoutHashes } = row;
      ({ data, error } = await write(withoutHashes as typeof row));
    }
    if (error || !data) {
      if (__DEV__) console.error('[publish] insert listing row: FAILED —', error?.message, error);
      set({ lastError: error?.message ?? i18n.t('myListings.insertUnknownError') });
      return null;
    }
    if (__DEV__) console.log('[publish] insert listing row: done, id', data.id);
    set({ lastError: null });

    const stats = await getSellerStats(session.user.id);
    const created = rowToListing(data as ListingRow, profileToSeller(profile, stats, (data as ListingRow).seller_presentation));
    set((state) => ({ listings: [created, ...state.listings] }));
    useListingsStore.getState().upsertLocal(created);
    if (__DEV__) console.log('[publish] finish: publish flow complete');
    return created;
  },

  updateListing: async (id, patch) => {
    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.category !== undefined) dbPatch.category = patch.category;
    // 'subcategory' in patch (not !== undefined) so clearing it — e.g. Edit
    // Listing switching to a category with no subcategories — actually writes
    // null instead of silently skipping the column because the new value is undefined.
    if ('subcategory' in patch) dbPatch.subcategory = patch.subcategory ?? null;
    if (patch.condition !== undefined) dbPatch.condition = patch.condition;
    if (patch.price !== undefined) dbPatch.price = patch.price;
    if (patch.currency !== undefined) dbPatch.currency = patch.currency;
    if (patch.city !== undefined) dbPatch.city = patch.city;
    if (patch.region !== undefined) dbPatch.region = patch.region;
    if (patch.images !== undefined) dbPatch.images = patch.images;
    if (patch.imagePublicIds !== undefined) dbPatch.image_public_ids = patch.imagePublicIds;
    if (patch.imageHashes?.length) dbPatch.image_hashes = patch.imageHashes;
    if (patch.negotiable !== undefined) dbPatch.negotiable = patch.negotiable;
    if (patch.attributes !== undefined) dbPatch.attributes = patch.attributes;
    if (patch.features !== undefined) dbPatch.features = patch.features;
    if (patch.sellerNotes !== undefined) dbPatch.seller_notes = patch.sellerNotes;
    if (patch.status !== undefined) dbPatch.status = patch.status;

    let { error } = await supabase.from('listings').update(dbPatch).eq('id', id);
    if (error && 'image_hashes' in dbPatch && isMissingHashColumn(error)) {
      const { image_hashes: _omit, ...withoutHashes } = dbPatch;
      ({ error } = await supabase.from('listings').update(withoutHashes).eq('id', id));
    }
    if (error) {
      if (__DEV__) console.error('[myListings] updateListing failed:', error.message);
      set({ lastError: error.message ?? i18n.t('myListings.saveChangesFailed') });
      return false;
    }
    set({ lastError: null });
    // Mirrors the `listings_set_sold_at` DB trigger (0010_listing_sold_at.sql)
    // client-side so soldAt is correct immediately, without waiting on a reload.
    const current = get().listings.find((l) => l.id === id);
    const soldAtPatch: Partial<Listing> =
      patch.status === undefined || !current || patch.status === current.status
        ? {}
        : patch.status === 'sold'
          ? { soldAt: Date.now() }
          : { soldAt: undefined };
    // The database records the drop itself (migration 0038); mirror it locally so the Price Drops screen is
    // right immediately. Same rule: a lower price in the same currency.
    const droppedPrice =
      current && patch.price !== undefined && patch.price > 0 && patch.price < current.price && (patch.currency ?? current.currency) === current.currency;
    set((state) => ({
      listings: state.listings.map((l) => (l.id === id ? { ...l, ...patch, ...soldAtPatch } : l)),
      priceDrops: droppedPrice
        ? [{ listingId: id, oldPrice: current.price, newPrice: patch.price as number, droppedAt: i18n.t('myListings.justNow') }, ...state.priceDrops.filter((d) => d.listingId !== id)]
        : state.priceDrops,
    }));
    useListingsStore.getState().patchLocal(id, { ...patch, ...soldAtPatch });
    return true;
  },

  // Only path that flips a listing to 'sold' — a seller's explicit
  // "I received payment" confirmation. Goes through the mark_listing_sold
  // RPC (not a plain table update) so it also flips any other still-pending
  // offer on this listing to 'sold', which requires SECURITY DEFINER since
  // offers has no direct update policy (see 0006_offers.sql).
  markSold: async (id) => {
    const { error } = await supabase.rpc('mark_listing_sold', { p_listing_id: id });
    if (error) {
      if (__DEV__) console.error('[myListings] markSold failed:', error.message);
      set({ lastError: error.message ?? i18n.t('myListings.saveChangesFailed') });
      return false;
    }
    set({ lastError: null });
    const current = get().listings.find((l) => l.id === id);
    const patch: Partial<Listing> = { status: 'sold', soldAt: Date.now() };
    set((state) => ({
      listings: state.listings.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
    if (current) useListingsStore.getState().patchLocal(id, patch);
    return true;
  },

  removeListing: async (id) => {
    const listing = get().listings.find((l) => l.id === id);
    if (listing?.images.length) {
      // Pre-migration rows may have no stored id here (an old Cloudinary
      // photo) — skipped, since there's no Cloudinary credential left to
      // resolve/delete it with.
      const publicIds = (listing.imagePublicIds ?? []).filter((p): p is string => !!p);
      if (publicIds.length) {
        const { failed } = await deleteR2Assets(publicIds);
        if (failed.length) {
          if (__DEV__) console.warn(`[R2] Listing delete: failed to clean up ${failed.length}/${publicIds.length} image(s):`, failed);
        }
      }
    }
    // The listing row is deleted regardless of R2 cleanup outcome — a
    // failed best-effort image cleanup should never block the user's delete.
    const { error } = await supabase.from('listings').delete().eq('id', id);
    if (error) {
      if (__DEV__) console.error('[myListings] removeListing failed:', error.message);
      set({ lastError: error.message ?? i18n.t('myListings.deleteFailed') });
      return false;
    }
    set({ lastError: null });
    set((state) => ({
      listings: state.listings.filter((l) => l.id !== id),
    }));
    useListingsStore.getState().removeLocal(id);
    return true;
  },

  setDiscount: async (id, newPrice, days, note, replace) => {
    const current = get().listings.find((l) => l.id === id);
    if (!current) return { ok: false, message: i18n.t('myListings.priceUpdateFailedFallback') };
    // 'forever' sends p_forever (migration 0081). A finite length keeps the four-argument call 0080 accepted, so it works either side of 0081.
    const { data, error } = await supabase.rpc(
      'set_listing_discount',
      days === 'forever'
        ? { p_listing: id, p_new_price: newPrice, p_days: null, p_note: note?.trim() || null, p_forever: true, ...(replace ? { p_replace: true } : {}) }
        : { p_listing: id, p_new_price: newPrice, p_days: days, p_note: note?.trim() || null, ...(replace ? { p_replace: true } : {}) }
    );
    if (error || !data) {
      // A rule refusal (e.g. price held 3 days) is expected and shown to the seller; warn so it doesn't raise the red error box.
      if (__DEV__) console.warn('[myListings] setDiscount refused:', error?.message);
      const message = error?.message ?? i18n.t('myListings.priceUpdateFailedFallback');
      set({ lastError: message });
      return { ok: false, message };
    }
    set({ lastError: null });
    // The database already recorded the price drop (trigger on listings.price) and told people who favorited it.
    const r = data as { price: number; original_price: number; ends_at: string | null; permanent?: boolean; note: string | null; started_at?: string | null };
    const permanent = r.permanent === true || r.ends_at == null;
    const patch: Partial<Listing> = {
      price: Number(r.price),
      discountOriginalPrice: Number(r.original_price),
      discountStartedAt: r.started_at ? new Date(r.started_at).getTime() : Date.now(),
      discountEndsAt: permanent ? undefined : new Date(r.ends_at as string).getTime(),
      discountPermanent: permanent,
      discountNote: r.note ?? undefined,
    };
    set((state) => ({
      listings: state.listings.map((l) => (l.id === id ? { ...l, ...patch } : l)),
      priceDrops: [
        { listingId: id, oldPrice: current.price, newPrice: patch.price as number, droppedAt: i18n.t('myListings.justNow') },
        ...state.priceDrops.filter((d) => d.listingId !== id),
      ],
    }));
    useListingsStore.getState().patchLocal(id, patch);
    return { ok: true, endsAt: patch.discountEndsAt };
  },

  endDiscount: async (id) => {
    const { data, error } = await supabase.rpc('end_listing_discount', { p_listing: id });
    if (error || !data) {
      if (__DEV__) console.error('[myListings] endDiscount failed:', error?.message);
      set({ lastError: error?.message ?? i18n.t('myListings.priceUpdateFailedFallback') });
      return false;
    }
    set({ lastError: null });
    const patch: Partial<Listing> = {
      price: Number((data as { price: number }).price),
      discountOriginalPrice: undefined,
      discountStartedAt: undefined,
      discountEndsAt: undefined,
      discountPermanent: undefined,
      discountNote: undefined,
    };
    set((state) => ({ listings: state.listings.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
    useListingsStore.getState().patchLocal(id, patch);
    return true;
  },

  reset: () => {
    get().load();
  },
}));

let listingsChannel: RealtimeChannel | null = null;

function subscribeRealtime(userId: string) {
  if (listingsChannel) supabase.removeChannel(listingsChannel);
  // Picks up server-side status/view changes this store didn't itself write —
  // e.g. respond_to_offer() flipping a listing to 'sold' when an offer is
  // accepted, or increment_listing_views() bumping views on someone else's
  // view — so My Listings / Profile stats update live instead of only after
  // this store's own updateListing()/setDiscount() optimistic patches.
  listingsChannel = supabase
    .channel(`my-listings-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'listings', filter: `user_id=eq.${userId}` }, () => {
      useMyListingsStore.getState().load();
    })
    .subscribe();
}

// Keyed on profile.id (not session.user.id): the session is set before the
// profile row finishes loading (see store/auth.ts's init()), so keying on
// session id fires load() one tick too early with profile still null, which
// makes load() bail out to an empty/zero state that nothing ever retriggers.
// Keying on profile.id instead means this only fires once the profile is
// actually ready. Same fix as store/language.ts already applies.
let lastUserId: string | null = null;
useAuthStore.subscribe((state) => {
  const uid = state.profile?.id ?? null;
  if (uid === lastUserId) return;
  lastUserId = uid;
  if (uid) {
    useMyListingsStore.getState().load();
    subscribeRealtime(uid);
  } else {
    useMyListingsStore.getState().reset();
    if (listingsChannel) supabase.removeChannel(listingsChannel);
    listingsChannel = null;
  }
});

// Coming back to the app after it sat in the background: realtime may have dropped while suspended, so re-read.
AppState.addEventListener('change', (next) => {
  if (next === 'active' && useAuthStore.getState().profile) useMyListingsStore.getState().load();
});
