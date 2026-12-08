-- ============================================================================
-- LIVA STUDIO — Normalized MySQL 8.0 Schema (19 Core SaaS & Broadcast Tables)
-- Status: Phase 1 Database Blueprint (Backend implementation scheduled Phase 11)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS agencies (
  id CHAR(36) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(120) NOT NULL UNIQUE,
  plan_tier ENUM('starter', 'agency', 'enterprise') NOT NULL DEFAULT 'agency',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id CHAR(36) PRIMARY KEY,
  agency_id CHAR(36) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  full_name VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('super_admin', 'agency_admin', 'studio_lead', 'operator', 'host') NOT NULL DEFAULT 'operator',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS brands (
  id CHAR(36) PRIMARY KEY,
  agency_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  code VARCHAR(64) NOT NULL,
  logo_url VARCHAR(512) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_brands_agency_code (agency_id, code),
  CONSTRAINT fk_brands_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS studios (
  id CHAR(36) PRIMARY KEY,
  agency_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  location VARCHAR(255) NULL,
  machine_fingerprint VARCHAR(128) NULL,
  status ENUM('idle', 'live', 'maintenance') NOT NULL DEFAULT 'idle',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_studios_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platform_accounts (
  id CHAR(36) PRIMARY KEY,
  agency_id CHAR(36) NOT NULL,
  brand_id CHAR(36) NOT NULL,
  platform ENUM('shopee', 'tiktok') NOT NULL,
  external_account_id VARCHAR(190) NOT NULL,
  account_display_name VARCHAR(190) NOT NULL,
  store_id VARCHAR(190) NULL,
  store_name VARCHAR(190) NULL,
  auth_status ENUM('connected', 'expired', 'revoked') NOT NULL DEFAULT 'connected',
  granted_scopes JSON NULL,
  live_api_eligible TINYINT(1) NOT NULL DEFAULT 0,
  chat_api_eligible TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_platform_account (platform, external_account_id),
  CONSTRAINT fk_platform_accounts_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE CASCADE,
  CONSTRAINT fk_platform_accounts_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS oauth_tokens (
  id CHAR(36) PRIMARY KEY,
  platform_account_id CHAR(36) NOT NULL UNIQUE,
  access_token_encrypted VARBINARY(2048) NOT NULL,
  refresh_token_encrypted VARBINARY(2048) NULL,
  encryption_key_version VARCHAR(32) NOT NULL DEFAULT 'v1',
  expires_at TIMESTAMP NULL,
  refresh_expires_at TIMESTAMP NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_oauth_tokens_account FOREIGN KEY (platform_account_id) REFERENCES platform_accounts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scenes (
  id CHAR(36) PRIMARY KEY,
  brand_id CHAR(36) NOT NULL,
  studio_id CHAR(36) NULL,
  name VARCHAR(160) NOT NULL,
  transition_type ENUM('cut', 'fade', 'slide') NOT NULL DEFAULT 'fade',
  transition_ms INT NOT NULL DEFAULT 300,
  is_standby TINYINT(1) NOT NULL DEFAULT 0,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_scenes_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE,
  CONSTRAINT fk_scenes_studio FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS scene_sources (
  id CHAR(36) PRIMARY KEY,
  scene_id CHAR(36) NOT NULL,
  name VARCHAR(160) NOT NULL,
  source_kind ENUM('camera', 'image', 'video', 'text', 'browser', 'promo_overlay') NOT NULL,
  config_json JSON NOT NULL,
  z_index INT NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  is_locked TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_scene_sources_scene FOREIGN KEY (scene_id) REFERENCES scenes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS filter_presets (
  id CHAR(36) PRIMARY KEY,
  brand_id CHAR(36) NULL,
  name VARCHAR(160) NOT NULL,
  category ENUM('beauty', 'color', 'chroma_key', 'combined') NOT NULL,
  settings_json JSON NOT NULL,
  created_by CHAR(36) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_filter_presets_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL,
  CONSTRAINT fk_filter_presets_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS media_assets (
  id CHAR(36) PRIMARY KEY,
  agency_id CHAR(36) NOT NULL,
  brand_id CHAR(36) NULL,
  asset_type ENUM('image', 'video', 'audio', 'lut', 'overlay') NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  storage_path VARCHAR(512) NOT NULL,
  mime_type VARCHAR(120) NOT NULL,
  file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_media_assets_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE CASCADE,
  CONSTRAINT fk_media_assets_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promotional_overlays (
  id CHAR(36) PRIMARY KEY,
  brand_id CHAR(36) NOT NULL,
  title VARCHAR(160) NOT NULL,
  overlay_type ENUM('banner', 'flash_sale', 'voucher', 'product_card', 'ticker') NOT NULL,
  payload_json JSON NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_promo_overlays_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS products (
  id CHAR(36) PRIMARY KEY,
  brand_id CHAR(36) NOT NULL,
  sku VARCHAR(120) NOT NULL,
  name VARCHAR(255) NOT NULL,
  price_idr BIGINT UNSIGNED NOT NULL DEFAULT 0,
  promo_price_idr BIGINT UNSIGNED NULL,
  image_url VARCHAR(512) NULL,
  external_shopee_id VARCHAR(120) NULL,
  external_tiktok_id VARCHAR(120) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_products_brand_sku (brand_id, sku),
  CONSTRAINT fk_products_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stream_profiles (
  id CHAR(36) PRIMARY KEY,
  brand_id CHAR(36) NOT NULL,
  platform ENUM('shopee', 'tiktok', 'custom_rtmp') NOT NULL,
  label VARCHAR(160) NOT NULL,
  rtmp_url VARCHAR(512) NOT NULL,
  stream_key_encrypted VARBINARY(1024) NOT NULL,
  resolution VARCHAR(32) NOT NULL DEFAULT '1920x1080',
  fps INT NOT NULL DEFAULT 30,
  bitrate_kbps INT NOT NULL DEFAULT 4500,
  encoder_preference ENUM('NVENC', 'AMD_AMF', 'INTEL_QSV', 'X264_FALLBACK') NOT NULL DEFAULT 'NVENC',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_stream_profiles_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stream_sessions (
  id CHAR(36) PRIMARY KEY,
  agency_id CHAR(36) NOT NULL,
  brand_id CHAR(36) NOT NULL,
  studio_id CHAR(36) NOT NULL,
  operator_user_id CHAR(36) NULL,
  title VARCHAR(255) NOT NULL,
  status ENUM('preparing', 'live', 'standby', 'ended', 'failed') NOT NULL DEFAULT 'preparing',
  started_at TIMESTAMP NULL,
  ended_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_stream_sessions_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE CASCADE,
  CONSTRAINT fk_stream_sessions_brand FOREIGN KEY (brand_id) REFERENCES brands(id) ON DELETE CASCADE,
  CONSTRAINT fk_stream_sessions_studio FOREIGN KEY (studio_id) REFERENCES studios(id) ON DELETE CASCADE,
  CONSTRAINT fk_stream_sessions_user FOREIGN KEY (operator_user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS stream_outputs (
  id CHAR(36) PRIMARY KEY,
  stream_session_id CHAR(36) NOT NULL,
  stream_profile_id CHAR(36) NULL,
  platform ENUM('shopee', 'tiktok', 'custom_rtmp') NOT NULL,
  status ENUM('connecting', 'live', 'standby', 'reconnecting', 'stopped', 'error') NOT NULL DEFAULT 'connecting',
  started_at TIMESTAMP NULL,
  ended_at TIMESTAMP NULL,
  dropped_frames INT UNSIGNED NOT NULL DEFAULT 0,
  avg_bitrate_kbps INT UNSIGNED NOT NULL DEFAULT 0,
  last_error TEXT NULL,
  CONSTRAINT fk_stream_outputs_session FOREIGN KEY (stream_session_id) REFERENCES stream_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_stream_outputs_profile FOREIGN KEY (stream_profile_id) REFERENCES stream_profiles(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS live_comments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  stream_session_id CHAR(36) NOT NULL,
  platform ENUM('shopee', 'tiktok') NOT NULL,
  external_comment_id VARCHAR(190) NULL,
  sender_name VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  is_pinned TINYINT(1) NOT NULL DEFAULT 0,
  received_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_live_comments_session_time (stream_session_id, received_at),
  CONSTRAINT fk_live_comments_session FOREIGN KEY (stream_session_id) REFERENCES stream_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS live_metrics (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  stream_session_id CHAR(36) NOT NULL,
  metric_source ENUM('local_engine', 'shopee_api', 'tiktok_api') NOT NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fps DECIMAL(5,2) NULL,
  bitrate_kbps INT UNSIGNED NULL,
  cpu_percent DECIMAL(5,2) NULL,
  gpu_percent DECIMAL(5,2) NULL,
  dropped_frames INT UNSIGNED NULL,
  concurrent_viewers INT UNSIGNED NULL,
  total_likes INT UNSIGNED NULL,
  total_comments INT UNSIGNED NULL,
  INDEX idx_live_metrics_session_time (stream_session_id, recorded_at),
  CONSTRAINT fk_live_metrics_session FOREIGN KEY (stream_session_id) REFERENCES stream_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS recordings (
  id CHAR(36) PRIMARY KEY,
  stream_session_id CHAR(36) NOT NULL,
  file_path VARCHAR(512) NOT NULL,
  container_format ENUM('mp4', 'mkv') NOT NULL DEFAULT 'mkv',
  duration_sec INT UNSIGNED NOT NULL DEFAULT 0,
  file_size_bytes BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_recordings_session FOREIGN KEY (stream_session_id) REFERENCES stream_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  agency_id CHAR(36) NOT NULL,
  user_id CHAR(36) NULL,
  action VARCHAR(120) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id VARCHAR(64) NULL,
  metadata_json JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_logs_agency_time (agency_id, created_at),
  CONSTRAINT fk_audit_logs_agency FOREIGN KEY (agency_id) REFERENCES agencies(id) ON DELETE CASCADE,
  CONSTRAINT fk_audit_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET FOREIGN_KEY_CHECKS = 1;
