import { LegalPageLayout, type PolicySection } from '../components/LegalPageLayout';
import { PageMeta } from '../components/PageMeta';

const TERMS_SECTIONS: PolicySection[] = [
  {
    title: '1. Definitions',
    paragraphs: [
      'Platform means the NurseGo mobile application and website.',
      'Patient means any individual registering or booking services through NurseGo.',
      'Healthcare Professional means a registered nurse, physiotherapist, or other healthcare professional authorized to provide services within the scope of applicable law.',
      'Partner Laboratory means a diagnostic laboratory engaged by NurseGo for sample collection and testing.',
      'Partner Pharmacy/Chemist means a licensed retail pharmacy supplying medicines through the Platform.',
    ],
  },
  {
    title: '2. Nature of Services',
    paragraphs: [
      'NurseGo is a technology-enabled healthcare platform that facilitates access to home healthcare services, laboratory investigations, and medicine delivery through licensed partners.',
      'NurseGo is not a hospital, emergency medical service, ambulance operator, pharmaceutical manufacturer, or diagnostic laboratory.',
      'Healthcare services are provided by qualified professionals acting within their legal scope of practice.',
    ],
  },
  {
    title: '3. Eligibility',
    paragraphs: ['Users must:'],
    bullets: [
      'Be at least 18 years of age, or be represented by a parent or legal guardian.',
      'Provide true and accurate information.',
      'Maintain confidentiality of login credentials.',
    ],
  },
  {
    title: '4. Services Available',
    paragraphs: ['Depending on availability and clinical suitability, NurseGo may facilitate:'],
    bullets: [
      'Home nursing care, IV & IM injections, and intravenous fluid administration',
      'Physiotherapy and mobility rehabilitation sessions',
      'Post-operative recovery care, suture/staple removal, drain care, and wound dressing',
      'Elderly care, vitals monitoring, and chronic care support',
      "Catheterization, Ryle's tube insertion and feeding tube care (where legally permitted)",
      'Nebulization and blood sugar monitoring',
      'Home blood sample collection and laboratory investigations',
      'Portable radiology (X-ray) and medicine ordering through licensed partners',
    ],
  },
  {
    title: '5. Prescription Requirement',
    paragraphs: [
      'Certain medicines, injections, procedures, and laboratory investigations require a valid prescription issued by a Registered Medical Practitioner.',
      'The Patient agrees to upload or produce a valid prescription whenever legally required, not to request administration of prescription medicines without a valid prescription, and understands that NurseGo and its partners may refuse service where required documentation is unavailable or appears invalid.',
    ],
  },
  {
    title: '6. Scope of Nursing & Clinical Practice',
    paragraphs: [
      'Healthcare professionals shall perform only those procedures that are legally permitted under applicable laws, professional standards, institutional protocols, and their training.',
      'NurseGo shall not compel any healthcare professional to perform a procedure beyond their lawful scope of practice.',
    ],
  },
  {
    title: '7. Medical Information',
    paragraphs: ['The Patient shall provide complete and accurate information regarding:'],
    bullets: [
      'Current illnesses and previous medical history',
      'Allergies and current medications',
      'Pregnancy, infectious diseases, surgeries, and any other information relevant to treatment',
    ],
  },
  {
    title: '8. Home Visit Conditions',
    paragraphs: ['The Patient shall:'],
    bullets: [
      'Provide a safe environment and maintain cleanliness suitable for healthcare procedures',
      'Ensure adequate lighting and secure aggressive pets',
      'Ensure respectful behaviour toward healthcare professionals',
    ],
  },
  {
    title: '9. Emergency Conditions',
    paragraphs: [
      'NurseGo is not an emergency response service.',
      'Patients experiencing chest pain, stroke symptoms, severe breathing difficulty, uncontrolled bleeding, seizures, loss of consciousness, or any life-threatening condition should immediately contact emergency services or proceed to the nearest hospital.',
    ],
  },
  {
    title: '10. Laboratory Services & Radiology',
    paragraphs: [
      'Laboratory investigations and diagnostic imaging are conducted by licensed partner diagnostic providers. Reports are prepared solely by the diagnostic provider and interpretation should be obtained from a qualified doctor.',
    ],
  },
  {
    title: '11. Medicine Orders',
    paragraphs: [
      'Medicine delivery is fulfilled through licensed partner pharmacies. Prescription medicines are supplied only upon verification of a valid prescription where required by law, and medicines once supplied are generally non-returnable except where permitted under applicable law.',
    ],
  },
  {
    title: '12. Appointment Scheduling & Payments',
    paragraphs: [
      'Appointments remain subject to healthcare professional availability, geographical coverage, weather, public emergencies, and clinical suitability. NurseGo may reschedule appointments where necessary.',
      'Payments shall be made using approved payment methods on the Platform, with applicable taxes charged in accordance with law.',
    ],
  },
  {
    title: '13. Cancellation and Refund',
    paragraphs: [
      "Cancellation and refunds are governed by NurseGo's Refund Policy. No refund may be available where the healthcare professional has already reached the Patient's location, consumables have been opened or used, medicines have been dispensed, or laboratory samples have already been collected.",
    ],
  },
  {
    title: '14. Right to Refuse Service & Account Suspension',
    paragraphs: [
      'NurseGo or its service partners may refuse, discontinue services, or suspend accounts where the requested service is unsafe, no valid prescription exists, the Patient requires hospitalisation, there is abusive conduct or harassment, fraudulent documents are submitted, or illegal activities are requested.',
    ],
  },
  {
    title: '15. Privacy & Limitation of Liability',
    paragraphs: [
      "Patient information is collected, processed, stored, and shared only as permitted under applicable Indian law and NurseGo's Privacy Policy.",
      'NurseGo exercises reasonable care while onboarding healthcare professionals and partners; however, treatment outcomes cannot be guaranteed and NurseGo is not responsible for complications arising from incorrect medical history, failure to follow medical advice, delayed treatment, or undisclosed allergies.',
    ],
  },
  {
    title: '16. Intellectual Property, Governing Laws & Jurisdiction',
    paragraphs: [
      'All trademarks, logos, content, software, and graphics associated with NurseGo remain the exclusive property of NurseGo Healthcare Company.',
      'These Terms are governed by the laws of India, including the Information Technology Act, 2000, Consumer Protection Act, 2019, Drugs and Cosmetics Act, 1940, Indian Nursing Council Act, 1947, and the Digital Personal Data Protection Act, 2023, as applicable. Any dispute shall be subject to the exclusive jurisdiction of competent courts having jurisdiction over NurseGo’s registered office.',
    ],
  },
  {
    title: '17. Amendments & Contact',
    paragraphs: [
      'NurseGo may revise these Terms at any time, effective upon publication on the Platform.',
      'NurseGo Healthcare Company\nEmail: nursegohealthcarecompany@gmail.com\nPhone / WhatsApp: +91 78140 12460',
    ],
  },
];

export default function Terms() {
  return (
    <>
      <PageMeta
        title="Terms and Conditions | NurseGo Healthcare Company"
        description="Read NurseGo Healthcare Company Terms and Conditions covering home nursing, physiotherapy, post-operative care, elderly care, prescriptions, cancellations, and platform policies."
        canonicalPath="/terms"
      />
      <LegalPageLayout
        title="Terms and Conditions"
        subtitle="NurseGo Healthcare Company • Last Updated: 2026"
        intro='These Terms and Conditions ("Terms") govern the use of the NurseGo mobile application, website, and related services ("Platform"). By registering, booking any healthcare service, ordering medicines, or availing laboratory services through NurseGo, you agree to these Terms.'
        sections={TERMS_SECTIONS}
        closing="By creating an account, booking a service, ordering medicines, or using the NurseGo Platform, you confirm that you have read, understood, and agreed to these Terms and Conditions."
      />
    </>
  );
}
