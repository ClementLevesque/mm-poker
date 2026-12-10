export const DEFAULT_AVATAR_URL = '/avatars/m-miam.png';

const SIZE_CLASSES = {
  xs: 'h-5 w-5',
  sm: 'h-8 w-8',
  md: 'h-10 w-10',
  lg: 'h-20 w-20',
} as const;

export const UserAvatar = ({
  src,
  name,
  size = 'sm',
  className = '',
}: {
  src?: string | null;
  name: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) => {
  const isCustom = Boolean(src);
  return (
    <img
      src={src || DEFAULT_AVATAR_URL}
      alt={name}
      className={`rounded-full border border-mm-stroke bg-mm-promo-light shrink-0 ${
        isCustom ? 'object-cover' : 'object-contain p-0.5'
      } ${SIZE_CLASSES[size]} ${className}`}
    />
  );
};
