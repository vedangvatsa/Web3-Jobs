/** Client-safe KOL avatar URLs (no Node fs). */

export const KOL_LOCAL_AVATAR_DIR = '/logo/kols';

export function kolLocalAvatarPublicPath(slug: string): string {
  return `${KOL_LOCAL_AVATAR_DIR}/${slug}.png`;
}