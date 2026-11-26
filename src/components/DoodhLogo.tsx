import React from 'react';

export const DoodhLogo: React.FC<{
  brandName?: string;
  logoUrl?: string;
  size?: 'md' | 'lg';
}> = ({ brandName = 'Bijjam Farms', logoUrl = '/bijjam-farms-logo.jpg', size = 'lg' }) => {
  const dims = size === 'lg' ? 'w-14 h-14' : 'w-12 h-12';
  return (
    <div
      className={`${dims} rounded-full bg-[#FCF9EE] p-0.5 shadow-md shrink-0 border-2 border-[#D9F99D]/70 overflow-hidden flex items-center justify-center`}
    >
      <img
        src={logoUrl || '/bijjam-farms-logo.jpg'}
        alt={brandName}
        className="w-full h-full object-cover rounded-full"
      />
    </div>
  );
};
