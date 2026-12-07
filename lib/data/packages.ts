import type { TravelPackage } from "@/lib/types";import { travelImages } from "@/lib/data/images";
export const packages: TravelPackage[] = [
 {title:"أيام بين مكة والمدينة",category:"تصور لرحلة العمرة",description:"نموذج إرشادي لبرنامج يجمع الإقامة والتنقل بين المدينتين. التفاصيل والتوفر تخضع للتأكيد.",duration:"مدة الرحلة حسب الطلب",image:travelImages.kaaba},
 {title:"اكتشف إسطنبول",category:"تصور لرحلة دولية",description:"أفكار لتجربة تجمع المعالم التاريخية والأحياء الحيوية. البرنامج قابل للتخصيص.",duration:"المدة حسب تفضيلك",image:travelImages.istanbul},
 {title:"القاهرة وما حولها",category:"تصور لرحلة داخلية",description:"استكشف مزيجاً من التاريخ والثقافة مع تخطيط يناسب اهتماماتك.",duration:"المدة حسب تفضيلك",image:travelImages.egypt}
];
