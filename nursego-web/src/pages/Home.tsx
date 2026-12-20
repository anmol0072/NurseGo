
import { useState, useEffect } from 'react';
import { Stethoscope, Activity, FileText, Download, ChevronRight, ChevronDown, HeartPulse, ShieldPlus, HeartHandshake } from 'lucide-react';
import { faqs } from '../faqData';
import { Navbar, Footer } from '../components/SiteChrome';
import { PageMeta } from '../components/PageMeta';

const AccordionItem = ({ question, answer }: { question: string, answer: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden mb-4 bg-white shadow-sm hover:shadow-md transition-shadow">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-6 py-4 flex justify-between items-center bg-white hover:bg-slate-50 transition-colors text-left"
      >
        <h3 className="text-lg font-bold text-slate-900 pr-4">{question}</h3>
        <ChevronDown className={`h-5 w-5 text-slate-400 transition-transform duration-300 ${isOpen ? 'transform rotate-180' : ''}`} />
      </button>
      {isOpen && (
        <div className="px-6 pb-5 bg-white">
          <p className="text-slate-600 leading-relaxed whitespace-pre-line">{answer}</p>
        </div>
      )}
    </div>
  );
};

const slides = [
  '/slides/slide1.jpeg',
  '/slides/slide2.jpeg',
  '/slides/slide3.jpeg',
  '/slides/slide4.jpeg',
  '/slides/slide5.jpeg',
  '/slides/slide6.jpeg',
  '/slides/slide7.jpeg'
];

function HeroSlideshow() {
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="relative h-[600px] w-full overflow-hidden bg-slate-900">
      {slides.map((slide, index) => (
        <div
          key={index}
          className={`absolute inset-0 transition-opacity duration-1000 ${
            index === currentSlide ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <img
            src={slide}
            alt={`Healthcare Slide ${index + 1}`}
            className="object-cover w-full h-full object-center"
          />
          <div className="absolute inset-0 bg-black/60" />
        </div>
      ))}
      
      <div className="absolute inset-0 flex items-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
          <div className="max-w-2xl text-white">
            <h1 className="text-4xl lg:text-6xl font-extrabold leading-tight mb-6">
              Professional Healthcare at Your <span className="text-blue-400">Doorstep</span>
            </h1>
            <p className="text-lg lg:text-xl text-slate-200 mb-8">
              Skip the hospital queues. NurseGo connects you with certified paramedical staff, nurses, and lab technicians for medical care, tests, and x-rays directly in your home.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <a href="#download" className="inline-flex justify-center items-center px-8 py-3.5 border border-transparent text-base font-medium rounded-full shadow-sm text-white bg-blue-600 hover:bg-blue-700 transition-colors">
                Download the App
                <ChevronRight className="ml-2 h-5 w-5" />
              </a>
              <a href="#services" className="inline-flex justify-center items-center px-8 py-3.5 border-2 border-white/30 text-base font-medium rounded-full text-white hover:bg-white/10 transition-colors">
                Explore Services
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Home() {
  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 flex flex-col">
      <PageMeta
        title="NurseGo Healthcare Company | Home Nursing, Physiotherapy & Lab Care"
        description="Book verified nurses, physiotherapists, elderly care specialists, blood tests, and portable X-rays at home with NurseGo in Chandigarh, Panchkula, Zirakpur, Kharar, and Mohali."
        canonicalPath="/"
      />
      {/* Navigation */}
      <Navbar isHome />

      <main className="flex-1">
      {/* Hero Slideshow Section */}
      <HeroSlideshow />

      {/* Services Section */}
      <section id="services" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Complete Medical Care at Home</h2>
            <p className="text-lg text-slate-600 max-w-2xl mx-auto">From post-consultation procedures to diagnostic testing, we bring the clinic to you.</p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 hover:shadow-lg transition-shadow">
              <div className="h-14 w-14 bg-blue-100 rounded-xl flex items-center justify-center mb-6">
                <Stethoscope className="h-7 w-7 text-blue-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Medical Procedures</h3>
              <p className="text-slate-600 mb-4">Professional nursing care including IV medication, catheterization, Ryle's tube insertion, and expert wound dressing.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 hover:shadow-lg transition-shadow">
              <div className="h-14 w-14 bg-cyan-100 rounded-xl flex items-center justify-center mb-6">
                <Activity className="h-7 w-7 text-cyan-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Laboratory Services</h3>
              <p className="text-slate-600 mb-4">Convenient blood sample collection from your home with fast, digital reporting delivered directly to your app.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 hover:shadow-lg transition-shadow">
              <div className="h-14 w-14 bg-indigo-100 rounded-xl flex items-center justify-center mb-6">
                <FileText className="h-7 w-7 text-indigo-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Radiology</h3>
              <p className="text-slate-600 mb-4">No need to travel with a fracture. We bring portable X-ray machines to your home for safe and quick imaging.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 hover:shadow-lg transition-shadow">
              <div className="h-14 w-14 bg-emerald-100 rounded-xl flex items-center justify-center mb-6">
                <HeartPulse className="h-7 w-7 text-emerald-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Physiotherapy</h3>
              <p className="text-slate-600 mb-4">Personalized home physiotherapy sessions for joint pain, sports injuries, stroke recovery, and orthopedic rehabilitation.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 hover:shadow-lg transition-shadow">
              <div className="h-14 w-14 bg-rose-100 rounded-xl flex items-center justify-center mb-6">
                <ShieldPlus className="h-7 w-7 text-rose-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Post-Operative Care</h3>
              <p className="text-slate-600 mb-4">Dedicated surgical recovery at home with sterile dressing changes, suture/staple removal, pain & IV therapy, and vitals tracking.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-8 border border-slate-100 hover:shadow-lg transition-shadow">
              <div className="h-14 w-14 bg-amber-100 rounded-xl flex items-center justify-center mb-6">
                <HeartHandshake className="h-7 w-7 text-amber-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">Elderly Care</h3>
              <p className="text-slate-600 mb-4">Compassionate senior support at home including daily vitals monitoring, medication management, feeding tube care, and mobility assistance.</p>
            </div>
          </div>
        </div>
      </section>

      {/* How it Works Section */}
      <section id="how-it-works" className="py-20 bg-slate-50">
         <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">How NurseGo Works</h2>
          </div>
          <div className="grid md:grid-cols-4 gap-8">
             <div className="relative">
               <div className="h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold mb-6 mx-auto relative z-10">1</div>
               <h3 className="text-lg font-bold text-center mb-2">Download App</h3>
               <p className="text-slate-600 text-center text-sm">Get the NurseGo app and create your patient profile.</p>
             </div>
             <div className="relative">
               <div className="h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold mb-6 mx-auto relative z-10">2</div>
               <h3 className="text-lg font-bold text-center mb-2">Upload Prescription</h3>
               <p className="text-slate-600 text-center text-sm">Upload your doctor's prescription for the required service.</p>
             </div>
             <div className="relative">
               <div className="h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold mb-6 mx-auto relative z-10">3</div>
               <h3 className="text-lg font-bold text-center mb-2">Track Arrival</h3>
               <p className="text-slate-600 text-center text-sm">Watch your certified nurse arrive via live GPS tracking.</p>
             </div>
             <div className="relative">
               <div className="h-16 w-16 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold mb-6 mx-auto relative z-10">4</div>
               <h3 className="text-lg font-bold text-center mb-2">Get Care</h3>
               <p className="text-slate-600 text-center text-sm">Receive professional medical care in the comfort of your home.</p>
             </div>
          </div>
         </div>
      </section>

      {/* CTA Section */}
      <section id="download" className="py-20 bg-blue-600 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl lg:text-4xl font-bold mb-6">Ready to Experience Healthcare at Home?</h2>
          <p className="text-blue-100 text-lg mb-10">Download the NurseGo app today and bring the clinic to your living room.</p>
          <div className="flex justify-center gap-4">
             <a
               href="https://play.google.com/store/apps/details?id=com.nursego.official"
               target="_blank"
               rel="noopener noreferrer"
               className="bg-black hover:bg-slate-900 text-white px-8 py-4 rounded-xl font-medium flex items-center gap-3 transition-colors"
             >
               <Download className="h-6 w-6" />
               <div className="text-left">
                 <div className="text-xs">GET IT ON</div>
                 <div className="text-lg font-bold leading-none">Google Play</div>
               </div>
             </a>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Frequently Asked Questions</h2>
            <p className="text-slate-600">Got questions? We've got answers.</p>
          </div>
          <div className="max-w-4xl mx-auto max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
            {faqs.map((faq, index) => (
              <AccordionItem key={index} question={faq.q} answer={faq.a} />
            ))}
          </div>
          <div className="mt-12 bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-3xl mx-auto shadow-sm">
            <h3 className="text-xl font-bold text-slate-900 mb-2">Have a different question?</h3>
            <p className="text-slate-600 mb-6">Our support team is available to help you with any inquiries regarding our services.</p>
            <a href="https://wa.me/917814012460" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-xl shadow-sm text-white bg-green-500 hover:bg-green-600 transition-colors">
              Ask us on WhatsApp
            </a>
          </div>
        </div>
      </section>
      </main>

      {/* Footer */}
      <Footer />

      {/* Floating WhatsApp Button */}
      <a 
        href="https://wa.me/917814012460" 
        target="_blank" 
        rel="noopener noreferrer"
        aria-label="Chat with NurseGo on WhatsApp"
        className="fixed bottom-6 right-6 bg-green-500 text-white p-4 rounded-full shadow-lg hover:bg-green-600 transition-colors z-50 flex items-center justify-center group"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" viewBox="0 0 16 16">
          <path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
        </svg>
      </a>
    </div>
  );
}

export default Home;
