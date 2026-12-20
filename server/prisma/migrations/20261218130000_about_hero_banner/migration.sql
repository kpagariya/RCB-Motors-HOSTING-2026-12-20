-- AlterEnum: add ABOUT_HERO banner placement (About page hero, managed in Admin > Banners)
ALTER TYPE "BannerPlacement" ADD VALUE IF NOT EXISTS 'ABOUT_HERO';
