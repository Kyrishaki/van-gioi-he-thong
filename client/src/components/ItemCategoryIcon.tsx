import React from 'react';
import {
  Anchor,
  Box,
  Compass,
  Fish,
  FlaskConical,
  Gem,
  Layers,
  Map as MapIcon,
  Package,
  ScrollText,
  Sparkles,
  Sprout,
  Sword,
  Ticket,
  Utensils,
  Wheat,
  Wrench,
} from 'lucide-react';
import type { ItemCategory } from '../../../shared/types';

interface Props {
  category?: ItemCategory | string;
  className?: string;
}

export const ItemCategoryIcon: React.FC<Props> = ({ category, className = 'h-3.5 w-3.5 stroke-[1.6]' }) => {
  switch (category) {
    case 'equipment':
      return <Sword className={`${className} text-[#f0cb78]`} />;
    case 'consumable':
    case 'pill':
      return <FlaskConical className={`${className} text-[#8fd6b4]`} />;
    case 'fish':
      return <Fish className={`${className} text-[#a9cbe2]`} />;
    case 'crop':
      return <Wheat className={`${className} text-[#8fd6b4]`} />;
    case 'seed':
      return <Sprout className={`${className} text-[#8fd6b4]`} />;
    case 'material':
      return <Gem className={`${className} text-[#a9cbe2]`} />;
    case 'bait':
    case 'lure':
      return <Anchor className={`${className} text-[#a9cbe2]`} />;
    case 'tool':
      return <Wrench className={`${className} text-[#e3b04b]`} />;
    case 'chest':
      return <Package className={`${className} text-[#e3b04b]`} />;
    case 'map':
      return <MapIcon className={`${className} text-[#a9cbe2]`} />;
    case 'pass':
      return <Ticket className={`${className} text-[#e3b04b]`} />;
    case 'dish':
      return <Utensils className={`${className} text-[#e3b04b]`} />;
    case 'artifact':
      return <Sparkles className={`${className} text-[#ff8f72]`} />;
    case 'book':
      return <ScrollText className={`${className} text-[#a9cbe2]`} />;
    case 'misc':
      return <Layers className={`${className} text-[#bda68a]`} />;
    case 'quest':
      return <Compass className={`${className} text-[#e3b04b]`} />;
    default:
      return <Box className={`${className} text-[#cdb99c]`} />;
  }
};
