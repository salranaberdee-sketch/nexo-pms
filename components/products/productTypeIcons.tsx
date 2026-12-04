/**
 * productTypeIcons — maps product_type / business_type text to a lucide icon.
 *
 * Matching strategy:
 *   1. normalize: trim + lowercase
 *   2. check includes() so partial matches work (e.g. "หลักสูตรออนไลน์" → GraduationCap)
 *   3. fallback: Package (generic box)
 *
 * To add a type: append a row to ICON_RULES — no other file needs changing.
 */
import {
  Package,
  GraduationCap,
  BookOpen,
  Stethoscope,
  ShoppingBag,
  Wrench,
  Dumbbell,
  Heart,
  Cpu,
  Building2,
  FileText,
  Layers,
  type LucideIcon,
} from 'lucide-react'

interface IconRule {
  keywords: string[]
  Icon: LucideIcon
}

const ICON_RULES: IconRule[] = [
  { keywords: ['หลักสูตร', 'คอร์ส', 'course', 'training', 'อบรม', 'workshop'], Icon: GraduationCap },
  { keywords: ['หนังสือ', 'ebook', 'e-book', 'book', 'สื่อ', 'บทเรียน'], Icon: BookOpen },
  { keywords: ['สุขภาพ', 'health', 'คลินิก', 'clinic', 'แพทย์', 'doctor', 'โรงพยาบาล', 'hospital'], Icon: Stethoscope },
  { keywords: ['สินค้า', 'product', 'ของ', 'retail', 'shop'], Icon: ShoppingBag },
  { keywords: ['บริการ', 'service', 'consulting', 'ที่ปรึกษา'], Icon: Wrench },
  { keywords: ['ออกกำลัง', 'fitness', 'gym', 'กีฬา', 'sport', 'โยคะ', 'yoga'], Icon: Dumbbell },
  { keywords: ['ความงาม', 'beauty', 'สปา', 'spa', 'นวด', 'massage'], Icon: Heart },
  { keywords: ['เทคโนโลยี', 'tech', 'software', 'app', 'saas', 'digital', 'ซอฟต์แวร์'], Icon: Cpu },
  { keywords: ['อสังหา', 'property', 'real estate', 'บ้าน', 'คอนโด', 'ที่ดิน'], Icon: Building2 },
  { keywords: ['เอกสาร', 'รายงาน', 'report', 'template', 'แบบฟอร์ม'], Icon: FileText },
  { keywords: ['แพ็กเกจ', 'package', 'bundle', 'แพลน', 'plan', 'subscription'], Icon: Layers },
]

/** Returns the best-matching LucideIcon component for a given product type string. */
export function getProductTypeIcon(productType: string | null | undefined): LucideIcon {
  if (!productType) return Package
  const normalized = productType.trim().toLowerCase()
  for (const rule of ICON_RULES) {
    if (rule.keywords.some(kw => normalized.includes(kw.toLowerCase()))) {
      return rule.Icon
    }
  }
  return Package
}
