import { faqs } from "@/lib/data/faqs";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export function FAQSection() {
  return (
    <section className="section faq-section" aria-label="الأسئلة الشائعة">
      <div className="container faq-layout">
        <SectionHeading eyebrow="أسئلة شائعة" title="إجابات تساعدك على التخطيط" description="معلومات أساسية حول الاستفسارات والباقات وإجراءات الحجز." />
        <Accordion type="single" collapsible defaultValue="faq-0" className="faq-list">
          {faqs.map((faq, index) => (
            <AccordionItem value={`faq-${index}`} className="faq-item reveal-on-scroll" key={faq.question}>
              <AccordionTrigger className="faq-question">{faq.question}</AccordionTrigger>
              <AccordionContent className="faq-answer">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
