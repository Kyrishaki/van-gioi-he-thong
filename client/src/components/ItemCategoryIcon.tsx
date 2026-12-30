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
      return <FlaskConical className={`${className} text-[#3ea875]`} />;
    case 'fish':
      return <Fish className={`${className} text-[#38bdf8]`} />;
    case 'crop':
      return <Wheat className={`${className} text-[#a3e635]`} />;
    case 'seed':
      return <Sprout className={`${className} text-[#4ade80]`} />;
    case 'material':
      return <Gem className={`${className} text-[#c084fc]`} />;
    case 'bait':
    case 'lure':
      return <Anchor className={`${className} text-[#7dd3fc]`} />;
    case 'tool':
      return <Wrench className={`${className} text-[#d4a853]`} />;
    case 'chest':
      return <Package className={`${className} text-[#fbbf24]`} />;
    case 'map':
      return <MapIcon className={`${className} text-[#60a5fa]`} />;
    case 'pass':
      return <Ticket className={`${className} text-[#f59e0b]`} />;
    case 'dish':
      return <Utensils className={`${className} text-[#fb923c]`} />;
    case 'artifact':
      return <Sparkles className={`${className} text-[#f472b6]`} />;
    case 'book':
      return <ScrollText className={`${className} text-[#93c5fd]`} />;
    case 'misc':
      return <Layers className={`${className} text-[#9c968c]`} />;
    case 'quest':
      return <Compass className={`${className} text-[#d4a853]`} />;
    default:
      return <Box className={`${className} text-[#b5b0a6]`} />;
  }
};
