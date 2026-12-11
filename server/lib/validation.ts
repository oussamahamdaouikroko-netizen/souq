import { z } from 'zod';
import { CONDITIONS, SUPPORTED_LOCALES } from '../../shared/constants';

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v === '' ? undefined : v));

export const emailSchema = z.string().trim().toLowerCase().email().max(190);

export const registerSchema = z.object({
  email: emailSchema,
  password: z.string().min(8).max(128),
  fullName: trimmed(2, 80),
  phone: z
    .string()
    .trim()
    .regex(/^(\+213|0)[5-7]\d{8}$/, 'Enter a valid Algerian mobile number')
    .optional()
    .or(z.literal('').transform(() => undefined)),
  locale: z.enum(SUPPORTED_LOCALES).default('fr'),
  becomeSeller: z.boolean().optional().default(false),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: 'You must accept the terms' }) }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(128),
});

export const forgotSchema = z.object({ email: emailSchema });

export const resetSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(8).max(128),
});

export const profileSchema = z.object({
  fullName: trimmed(2, 80),
  phone: optionalText(20),
  bio: optionalText(500),
  city: optionalText(80),
  wilaya: optionalText(80),
  address: optionalText(200),
  avatarUrl: z.string().max(1_500_000).optional(),
  locale: z.enum(SUPPORTED_LOCALES).optional(),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const imageSchema = z.object({
  url: trimmed(1, 500),
  alt: optionalText(160),
});

export const productSchema = z.object({
  title: trimmed(8, 120),
  description: trimmed(30, 4000),
  categoryId: trimmed(2, 60),
  subcategoryId: optionalText(60),
  price: z.coerce.number().int().min(50).max(500_000_000),
  isNegotiable: z.boolean().default(false),
  condition: z.enum(CONDITIONS),
  brand: optionalText(60),
  city: trimmed(2, 80),
  wilaya: trimmed(2, 80),
  contactPreference: z.enum(['chat', 'phone', 'both']).default('chat'),
  images: z.array(imageSchema).min(1).max(8),
  videoUrl: optionalText(300),
  status: z.enum(['draft', 'active']).optional().default('active'),
});

export const productUpdateSchema = productSchema.partial().extend({
  status: z.enum(['draft', 'active', 'paused', 'sold']).optional(),
});

export const messageSchema = z.object({ body: trimmed(1, 2000) });

export const startConversationSchema = z.object({
  productId: trimmed(1, 60),
  body: trimmed(1, 2000),
});

export const favoriteSchema = z.object({ productId: trimmed(1, 60) });

export const reportSchema = z.object({
  productId: trimmed(1, 60),
  reason: z.enum([
    'counterfeit',
    'prohibited',
    'misleading',
    'wrong_category',
    'suspicious_seller',
    'offensive',
    'other',
  ]),
  details: optionalText(1000),
});

export const orderSchema = z.object({
  productId: trimmed(1, 60),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
  paymentMethod: z.enum(['cod', 'direct', 'baridimob', 'cib']).default('cod'),
  deliveryName: trimmed(2, 80),
  deliveryPhone: z
    .string()
    .trim()
    .regex(/^(\+213|0)[5-7]\d{8}$/, 'Enter a valid Algerian mobile number'),
  deliveryAddress: trimmed(5, 200),
  deliveryCity: trimmed(2, 80),
  notes: optionalText(500),
});

export const orderStatusSchema = z.object({
  status: z.enum(['confirmed', 'shipped', 'completed', 'cancelled', 'refunded']),
  paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).optional(),
});

export const reviewSchema = z.object({
  orderId: trimmed(1, 60),
  rating: z.coerce.number().int().min(1).max(5),
  comment: trimmed(3, 1000),
});

export const reviewResponseSchema = z.object({ response: trimmed(2, 1000) });

export const storeSchema = z.object({
  name: trimmed(2, 80),
  description: optionalText(1500),
  city: trimmed(2, 80),
  wilaya: trimmed(2, 80),
  phone: optionalText(20),
  email: optionalText(190),
  responseTime: z.enum(['1h', '24h', '48h', '72h']).optional(),
  logoUrl: optionalText(300),
  coverUrl: optionalText(300),
});

export const categorySchema = z.object({
  slug: optionalText(80),
  nameEn: trimmed(2, 80),
  nameFr: trimmed(2, 80),
  nameAr: trimmed(2, 80),
  icon: optionalText(60),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const subcategorySchema = z.object({
  categoryId: trimmed(1, 60),
  slug: optionalText(80),
  nameEn: trimmed(2, 80),
  nameFr: trimmed(2, 80),
  nameAr: trimmed(2, 80),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(['user', 'admin']).optional(),
  status: z.enum(['active', 'suspended']).optional(),
  isSeller: z.boolean().optional(),
});

export const adminReportUpdateSchema = z.object({
  status: z.enum(['open', 'reviewing', 'resolved', 'dismissed']),
  resolutionNote: optionalText(1000),
});

export const adminReviewUpdateSchema = z.object({
  status: z.enum(['published', 'hidden']),
});

export const settingsSchema = z.record(z.string().max(2000));

export type ProductInput = z.infer<typeof productSchema>;
