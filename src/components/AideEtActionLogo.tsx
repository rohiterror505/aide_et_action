import React from 'react';
import aeaLogo from '../assets/aide-et-action-logo.png';

interface AideEtActionLogoProps {
  className?: string;
  alt?: string;
}

export const AideEtActionLogo: React.FC<AideEtActionLogoProps> = ({
  className = 'h-9',
  alt = 'Aide et Action — Changing the world through Education',
}) => {
  return (
    <img
      src={aeaLogo}
      alt={alt}
      className={`w-auto object-contain select-none ${className}`}
      draggable={false}
    />
  );
};
