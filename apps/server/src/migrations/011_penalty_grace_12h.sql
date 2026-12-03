-- Overhaul ticket 14: Grace mặc định 12 giờ; Owner đã có cài đặt cũ (24h) được đặt về 12.
UPDATE settings SET value = '12' WHERE key = 'gracePeriodHours';
