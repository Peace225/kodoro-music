// =====================================================
// KÖDÖRÖ MUSIC - Shared Types
// =====================================================

// --- TYPES UTILITAIRES ---
export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type ContentStatus = "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED";
export type Currency = "XAF";

// --- USERS / ROLES ---
export type UserRole =
  | "FAN"
  | "ARTIST"
  | "PRODUCER"
  | "MANAGER"
  | "MODERATOR"
  | "FINANCE_MANAGER"
  | "ADMIN"
  | "SUPER_ADMIN";

export interface Profile {
  id: string;
  username: string;
  email: string;
  avatar_url?: string;
  phone?: string;
  country?: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

// --- ARTISTES ---
export interface Artist {
  id: string;
  user_id: string;
  stage_name: string;
  bio?: string;
  avatar_url?: string;
  genres: string[];
  verified: boolean;
  verification_status: VerificationStatus;
  wallet_id?: string;
  total_sales: number;
  total_streams: number;
  followers_count: number;
  social_links?: {
    facebook?: string;
    instagram?: string;
    youtube?: string;
    tiktok?: string;
  };
  created_at: string;
}

export interface ArtistVerification {
  id: string;
  artist_id: string;
  document_url?: string;
  status: VerificationStatus;
  reviewed_by?: string;
  created_at: string;
}

// --- MUSIQUES & ALBUMS ---
export type MusicType = "SINGLE" | "EP" | "ALBUM";

export interface Song {
  id: string;
  artist_id: string;
  title: string;
  description?: string;
  type: MusicType;
  genre?: string;
  cover_url: string;
  audio_url: string;
  duration?: number;
  price: number;
  status: ContentStatus;
  is_published: boolean;
  total_sales: number;
  total_downloads: number;
  total_streams: number;
  created_at: string;
}

export interface Album {
  id: string;
  artist_id: string;
  title: string;
  description?: string;
  cover_url: string;
  release_date: string;
  price: number;
  status: ContentStatus;
  songs?: Song[];
  created_at: string;
}

// --- PLAYLISTS / FAVORIS ---
export interface Playlist {
  id: string;
  user_id: string;
  name: string;
  cover_url?: string;
  songs: Song[];
  created_at: string;
}

export interface Favorite {
  id: string;
  user_id: string;
  song_id: string;
  created_at: string;
}

// --- PORTEFEUILLE & TRANSACTIONS ---
export type TransactionType = "DEPOSIT" | "PURCHASE" | "WITHDRAWAL" | "DONATION";
export type TransactionStatus = "PENDING" | "COMPLETED" | "FAILED" | "CANCELLED";
export type PaymentProvider = "ORANGE_MONEY" | "AIRTEL_MONEY" | "MOOV_MONEY" | "MTN_MONEY" | "CARD" | "PAYPAL";

export interface Wallet {
  id: string;
  user_id: string;
  balance: number;
  currency: Currency;
  total_income: number;
  total_withdraw: number;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  artist_id?: string;
  song_id?: string;
  amount: number;
  currency: Currency;
  type: TransactionType;
  status: TransactionStatus;
  provider: PaymentProvider;
  reference?: string;
  created_at: string;
}

export interface PlatformRevenue {
  id: string;
  transaction_id: string;
  commission_rate: number;
  platform_amount: number;
  artist_amount: number;
  created_at: string;
}

export interface Withdrawal {
  id: string;
  artist_id: string;
  amount: number;
  provider: PaymentProvider;
  phone_number: string;
  status: "PENDING" | "APPROVED" | "PAID" | "REJECTED";
  approved_by?: string;
  created_at: string;
}

// --- EVENEMENTS & TICKETING ---
export interface Event {
  id: string;
  organizer_id: string;
  title: string;
  description?: string;
  image_url?: string;
  date: string;
  location: string;
  ticket_price: number;
  capacity?: number;
  status: "UPCOMING" | "ONGOING" | "FINISHED";
  created_at: string;
}

export interface Ticket {
  id: string;
  event_id: string;
  user_id: string;
  qr_code_hash: string;
  is_used: boolean;
  created_at: string;
}

// --- ADMINISTRATION & SÉCURITÉ ---
export interface Permission {
  id: string;
  name: string;
  description?: string;
}

export interface RolePermission {
  role: UserRole;
  permission_id: string;
}

export interface AuditLog {
  id: string;
  user_id: string;
  action: string;
  description: string;
  ip_address?: string;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  read: boolean;
  created_at: string;
}