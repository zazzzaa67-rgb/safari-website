import { Badge } from "@/components/ui/badge";

export function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="section-head reveal-on-scroll">
      <Badge variant="secondary" className="eyebrow section-eyebrow">{eyebrow}</Badge>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}
