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
      return <Sword className={`${className} text-gold-ink`} />;
    case 'consumable':
    case 'pill':
      return <FlaskConical className={`${className} text-jade-ink`} />;
    case 'fish':
      return <Fish className={`${className} text-azure-ink`} />;
    case 'crop':
      return <Wheat className={`${className} text-jade-ink`} />;
    case 'seed':
      return <Sprout className={`${className} text-jade-ink`} />;
    case 'material':
      return <Gem className={`${className} text-plum-ink`} />;
    case 'bait':
    case 'lure':
      return <Anchor className={`${className} text-azure-ink`} />;
    case 'tool':
      return <Wrench className={`${className} text-gold-ink`} />;
    case 'chest':
      return <Package className={`${className} text-gold-ink`} />;
    case 'map':
      return <MapIcon className={`${className} text-azure-ink`} />;
    case 'pass':
      return <Ticket className={`${className} text-gold-ink`} />;
    case 'dish':
      return <Utensils className={`${className} text-gold-ink`} />;
    case 'artifact':
      return <Sparkles className={`${className} text-plum-ink`} />;
    case 'book':
      return <ScrollText className={`${className} text-azure-ink`} />;
    case 'misc':
      return <Layers className={`${className} text-ink-3`} />;
    case 'quest':
      return <Compass className={`${className} text-gold-ink`} />;
    default:
      return <Box className={`${className} text-ink-3`} />;
  }
};
