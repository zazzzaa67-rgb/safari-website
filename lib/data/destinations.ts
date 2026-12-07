import type { Destination } from "@/lib/types";import { travelImages } from "@/lib/data/images";
export const destinations: Destination[] = [
 {name:"السعودية",subtitle:"رحلات روحانية وتجارب متنوعة",image:travelImages.kaaba},
 {name:"مصر",subtitle:"تاريخ عريق وسحر النيل",image:travelImages.egypt},
 {name:"تركيا",subtitle:"ثقافة وطبيعة في مكان واحد",image:travelImages.istanbul},
 {name:"الإمارات",subtitle:"وجهة عصرية وتجارب فريدة",image:travelImages.dubai},
 {name:"ماليزيا",subtitle:"طبيعة استوائية ومدن نابضة",image:travelImages.malaysia}
];
