import { faqs } from "@/lib/data/faqs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { travelImages } from "@/lib/data/images";
import Image from "next/image";
import { CircleHelp } from "lucide-react";

export function FAQSection() {
  return (
    <section className="section faq-section" aria-label="الأسئلة الشائعة">
      <div className="container faq-layout">
        <div className="faq-intro section-head reveal-on-scroll">
          <div className="faq-eyebrow"><CircleHelp aria-hidden="true" /> أسئلة شائعة</div>
          <h2><span className="faq-title-line">إجابات تساعدك على</span><span className="faq-title-highlight">التخطيط</span></h2>
          <p>معلومات أساسية حول الاستفسارات والباقات والإجراءات قبل الحجز.</p>
          <div className="faq-illustration" aria-hidden="true">
            <Image src={travelImages.kaaba} alt="" fill sizes="(max-width: 900px) 90vw, 42vw" className="faq-illustration-photo" />
            <div className="faq-illustration-fade" />
            <div className="faq-help-bubble"><span aria-hidden="true">?</span></div>
            <div className="faq-chat-bubble"><span className="faq-chat-dots"><i /><i /><i /></span></div>
            <span className="faq-illustration-orbit" />
          </div>
        </div>
        <Accordion type="single" collapsible defaultValue="faq-0" className="faq-list">
          {faqs.map((faq, index) => (
            <AccordionItem value={`faq-${index}`} className="faq-item reveal-on-scroll" key={faq.question}>
              <AccordionTrigger className="faq-question"><span className="faq-question-text">{faq.question}</span></AccordionTrigger>
              <AccordionContent className="faq-answer">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
