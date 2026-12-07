import { faqs } from "@/lib/data/faqs";import { SectionHeading } from "@/components/ui/SectionHeading";
export function FAQSection(){return <section className="section faq-section"><div className="container faq-layout"><SectionHeading eyebrow="أسئلة شائعة" title="إجابات تساعدك على التخطيط" description="معلومات أساسية حول الاستفسارات والباقات وإجراءات الحجز."/><div className="faq-list">{faqs.map((faq,index)=><details className="faq-item reveal-on-scroll" key={faq.question} open={index===0}><summary>{faq.question}</summary><p>{faq.answer}</p></details>)}</div></div></section>}


