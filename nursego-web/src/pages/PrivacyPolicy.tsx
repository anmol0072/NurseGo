import { LegalPageLayout, type PolicySection } from '../components/LegalPageLayout';
import { PageMeta } from '../components/PageMeta';

const PRIVACY_SECTIONS: PolicySection[] = [
  {
    title: '1. Introduction',
    paragraphs: [
      'Welcome to NurseGo Healthcare Company ("NurseGo", "we", "our", or "us"). Your privacy is important to us. This Privacy Policy explains how NurseGo collects, uses, stores, shares, and protects your personal and health information when you use our mobile application, website, or related services.',
      'By registering on NurseGo or using our services, you consent to the collection and processing of your information as described in this Privacy Policy.',
    ],
  },
  {
    title: '2. Information We Collect',
    paragraphs: ['Depending on the services you use, we may collect:'],
    bullets: [
      'Personal Information: Full name, date of birth, gender, mobile number, email address, residential address, emergency contact details, and verification identity details.',
      'Health Information: Medical history, current illnesses, allergies, prescriptions, diagnostic reports, laboratory results, medication details, vital signs, physiotherapy/post-operative notes, and nursing records.',
      'Payment Information: Billing details, transaction records, and refund details. NurseGo does not store complete debit or credit card numbers.',
      'Device Information: Device model, operating system, IP address, app version, crash reports, and browser information.',
      'Location Information: With your permission, location data to identify your address for home visits, assign nearby healthcare professionals, and track live service arrival.',
    ],
  },
  {
    title: '3. How We Use Your Information',
    paragraphs: ['We use your information to:'],
    bullets: [
      'Create and manage your account and schedule home healthcare visits',
      'Connect you with certified nurses, physiotherapists, elderly care staff, laboratories, and pharmacies',
      'Process payments, refunds, and maintain medical records',
      'Send appointment updates, prevent fraud, improve services, and comply with legal obligations',
    ],
  },
  {
    title: '4. Sharing of Information',
    paragraphs: ['We do not sell your personal information to third parties. We share information only where necessary with:'],
    bullets: [
      'Treating healthcare professionals providing your home care',
      'Partner diagnostic laboratories and licensed pharmacies fulfilling your orders',
      'Secure payment gateways and technology providers acting on our behalf',
      'Government authorities, courts, or law enforcement when legally required',
    ],
  },
  {
    title: '5. Data Security & Retention',
    paragraphs: [
      'NurseGo implements reasonable technical and organizational safeguards including encryption in transit, secure authentication controls, restricted role-based access to medical records, and regular monitoring.',
      'We retain personal and medical information only for as long as reasonably necessary to provide healthcare services, meet legal and clinical obligations, resolve disputes, and prevent fraud. When no longer required, data is securely deleted or anonymized.',
    ],
  },
  {
    title: '6. Your Rights & Account Deletion',
    paragraphs: ['Subject to applicable law, you may request to:'],
    bullets: [
      'Access your personal information or request correction of inaccurate records',
      'Update your profile or withdraw consent for optional processing activities',
      'Request deletion of your account and associated data where legally permissible',
    ],
  },
  {
    title: '7. Cookies, Children & Third-Party Services',
    paragraphs: [
      'Our website and application may use cookies or local storage to maintain functionality and remember preferences.',
      'NurseGo services for minors may only be used under the supervision of a parent or legal guardian. Third-party services integrated with the Platform (payment gateways, maps, diagnostic/pharmacy partners) are governed by their own privacy policies.',
    ],
  },
  {
    title: '8. Applicable Law & Grievance Redressal',
    paragraphs: [
      'This Privacy Policy is governed by the laws of India, including the Digital Personal Data Protection Act, 2023, the Information Technology Act, 2000, and the Consumer Protection Act, 2019.',
      'Privacy / Grievance Officer\nNurseGo Healthcare Company\nEmail: nursegohealthcarecompany@gmail.com\nPhone / WhatsApp: +91 78140 12460',
    ],
  },
];

export default function PrivacyPolicy() {
  return (
    <>
      <PageMeta
        title="Privacy Policy | NurseGo Healthcare Company"
        description="Read the NurseGo Healthcare Company Privacy Policy explaining how patient personal, health, location, and payment information is protected."
        canonicalPath="/privacy-policy"
      />
      <LegalPageLayout
        title="Privacy Policy"
        subtitle="NurseGo Healthcare Company • Last Updated: 2026"
        intro="This Privacy Policy describes how NurseGo Healthcare Company handles personal, medical, location, and payment information across the NurseGo website and mobile application."
        sections={PRIVACY_SECTIONS}
        closing="By creating an account, booking a healthcare service, or otherwise using the NurseGo Platform, you acknowledge that you have read, understood, and agreed to this Privacy Policy."
      />
    </>
  );
}
