import { ItemId } from '../game/types';

interface ItemIconProps {
  itemId: ItemId;
  className?: string;
}

export function ItemIcon({ itemId, className = 'w-6 h-6' }: ItemIconProps) {
  switch (itemId) {
    case 'study_key':
    case 'padlock_key':
    case 'safe_key':
    case 'master_key':
    case 'clock_key':
    case 'latch_key': {
      const fill =
        itemId === 'master_key'
          ? '#f2c94c'
          : itemId === 'padlock_key'
            ? '#9aa8b8'
            : itemId === 'safe_key'
              ? '#dfb864'
              : itemId === 'clock_key'
                ? '#e6b25c'
                : itemId === 'latch_key'
                  ? '#e07a48'
                  : '#d4a64a';
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="7.5" cy="12" r="4.2" stroke="#18120c" strokeWidth="3.5" />
          <circle cx="7.5" cy="12" r="4.2" stroke={fill} strokeWidth="2.1" />
          {itemId === 'clock_key' && (
            <path d="M5.5 7.5V5M9.5 7.5V5" stroke={fill} strokeWidth="1.8" strokeLinecap="round" />
          )}
          {itemId === 'latch_key' && (
            <circle cx="7.5" cy="12" r="1.4" fill="#f59e0b" />
          )}
          <path d="M11.5 12H21M17 12V15.5M20 12V16" stroke="#18120c" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M11.5 12H21M17 12V15.5M20 12V16" stroke={fill} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    case 'wire_cutters':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M5 19L12 11M19 19L12 11" stroke="#b83b32" strokeWidth="3" strokeLinecap="round" />
          <path d="M12 11L9 4.5M12 11L15 4.5" stroke="#aab4be" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="12" cy="11" r="2" fill="#d4a64a" stroke="#141414" strokeWidth="1" />
        </svg>
      );
    case 'crowbar':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M5 19L15.5 6.5C17 4.8 19.5 5 20 7.2"
            stroke="#b54a3a"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path d="M4.5 19.5L7 17" stroke="#9aa3ad" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'screwdriver':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M5 19L10.5 13.5" stroke="#9c2c24" strokeWidth="4" strokeLinecap="round" />
          <path d="M11 13L18.5 5.5" stroke="#9eb1c2" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M18 6L20 4" stroke="#d4e0eb" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'breaker_fuse':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="8" width="4" height="8" rx="1" fill="#c98842" stroke="#18120c" strokeWidth="1.4" />
          <rect x="16" y="8" width="4" height="8" rx="1" fill="#c98842" stroke="#18120c" strokeWidth="1.4" />
          <rect x="8" y="8.5" width="8" height="7" fill="#233742" stroke="#5cc8dc" strokeWidth="1.4" />
          <path d="M12.6 9.5L10.4 12.2H12.2L11.3 14.7L13.7 11.9H11.9L12.6 9.5Z" fill="#7ae2f5" />
        </svg>
      );
    case 'glass_bottle':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path
            d="M10 3H14V7.2L16.5 10.5V20C16.5 20.6 16 21 15.5 21H8.5C8 21 7.5 20.6 7.5 20V10.5L10 7.2V3Z"
            fill="#48856c"
            stroke="#16211c"
            strokeWidth="1.6"
          />
          <rect x="9.5" y="12.5" width="5" height="4.5" fill="#d6cab1" />
        </svg>
      );
    case 'tin_mug':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="7" width="10" height="12" rx="1.5" fill="#7c8791" stroke="#181b1f" strokeWidth="1.6" />
          <path d="M16 9.5H18.5C19.6 9.5 20 10.4 20 11.5V14.5C20 15.6 19.6 16.5 18.5 16.5H16" stroke="#7c8791" strokeWidth="2.2" />
        </svg>
      );
  }
}
