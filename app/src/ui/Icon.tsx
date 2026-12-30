import {
  ArrowDownLeft,
  ArrowLeftRight,
  Banknote,
  BellRing,
  Bus,
  Coins,
  CreditCard,
  GraduationCap,
  HandCoins,
  type LucideIcon,
  Pill,
  Plane,
  ReceiptText,
  Repeat,
  Scissors,
  Settings,
  ShieldPlus,
  ShoppingCart,
  Sofa,
  Tag,
  TrendingUp,
  User,
  Utensils,
} from 'lucide-react';

/** Names stored in the Categorias tab, plus the ones the screens use. */
const ICONS: Record<string, LucideIcon> = {
  groceries: ShoppingCart,
  restaurant: Utensils,
  transport: Bus,
  utilities: ReceiptText,
  subscription: Repeat,
  health: Pill,
  insurance: ShieldPlus,
  education: GraduationCap,
  travel: Plane,
  home: Sofa,
  person: User,
  income: ArrowDownLeft,
  investment: TrendingUp,
  tag: Tag,
  transfer: ArrowLeftRight,
  loan: HandCoins,
  card: CreditCard,
  cash: Banknote,
  cutoff: Scissors,
  review: BellRing,
  currencies: Coins,
  settings: Settings,
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const Glyph = ICONS[name] ?? Tag;
  return <Glyph size={size} strokeWidth={1.75} aria-hidden />;
}
