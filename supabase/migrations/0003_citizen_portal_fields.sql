-- NIVARA — Migration 0003: Citizen Portal Profile & Property Display Fields

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS ward_id UUID REFERENCES public.wards(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

ALTER TABLE public.properties
  ADD COLUMN IF NOT EXISTS property_name TEXT;
