import {
  Smartphone,
  Shirt,
  Armchair,
  Car,
  Landmark,
  BookOpen,
  Dumbbell,
  Palette,
  Baby,
  Wrench,
  Guitar,
  Utensils,
  Package,
  type LucideProps,
} from 'lucide-react';

const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  smartphone: Smartphone,
  shirt: Shirt,
  armchair: Armchair,
  car: Car,
  landmark: Landmark,
  'book-open': BookOpen,
  dumbbell: Dumbbell,
  palette: Palette,
  baby: Baby,
  wrench: Wrench,
  guitar: Guitar,
  utensils: Utensils,
};

export function CategoryIcon({ name, ...props }: { name?: string | null } & Omit<LucideProps, 'name'>) {
  const Icon = (name && ICONS[name]) || Package;
  return <Icon {...props} />;
}
