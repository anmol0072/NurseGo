import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

export function Navbar({ isHome = false }: { isHome?: boolean }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const navLink = (hash: string) => (isHome ? hash : `/${hash}`);

  return (
    <nav className="bg-white shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          <Link to="/" className="flex items-center gap-2">
            <img src="/nursego_logo.png" alt="NurseGo Logo" className="h-8 w-auto object-contain" />
            <span className="font-bold text-2xl"><span className="text-blue-600">Nurse</span><span className="text-green-500">Go</span></span>
          </Link>

          <div className="hidden md:flex space-x-8 items-center">
            <a href={navLink('#services')} className="text-slate-600 hover:text-blue-600 font-medium">Services</a>
            <a href={navLink('#how-it-works')} className="text-slate-600 hover:text-blue-600 font-medium">How it Works</a>
            <a href={navLink('#faq')} className="text-slate-600 hover:text-blue-600 font-medium">FAQ</a>
            <a href={navLink('#download')} className="bg-blue-600 hover:bg-blue-700 text-white font-medium px-5 py-2 rounded-full text-sm transition-colors">Download App</a>
          </div>

          <div className="md:hidden flex items-center">
            <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-slate-600" aria-label="Toggle menu">
              {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {isMobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-100 px-4 pt-2 pb-6 shadow-lg absolute w-full">
          <div className="flex flex-col space-y-4 mt-4">
            <a href={navLink('#services')} onClick={() => setIsMobileMenuOpen(false)} className="text-slate-600 font-medium">Services</a>
            <a href={navLink('#how-it-works')} onClick={() => setIsMobileMenuOpen(false)} className="text-slate-600 font-medium">How it Works</a>
            <a href={navLink('#faq')} onClick={() => setIsMobileMenuOpen(false)} className="text-slate-600 font-medium">FAQ</a>
            <Link to="/terms" onClick={() => setIsMobileMenuOpen(false)} className="text-slate-600 font-medium">Terms & Conditions</Link>
            <Link to="/privacy-policy" onClick={() => setIsMobileMenuOpen(false)} className="text-slate-600 font-medium">Privacy Policy</Link>
            <a href={navLink('#download')} onClick={() => setIsMobileMenuOpen(false)} className="bg-blue-600 text-white text-center font-bold px-4 py-2.5 rounded-lg">Download App</a>
          </div>
        </div>
      )}
    </nav>
  );
}

export function Footer() {
  return (
    <footer className="bg-white py-12 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center md:text-left">
        <div className="grid md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 justify-center md:justify-start mb-4">
              <img src="/nursego_logo.png" alt="NurseGo Logo" className="h-6 w-auto object-contain" />
              <span className="font-bold text-xl"><span className="text-blue-600">Nurse</span><span className="text-green-500">Go</span></span>
            </div>
            <p className="text-slate-500 text-sm">NurseGO Healthcare Company.<br />Professional medical care at your doorstep.</p>
          </div>
          <div>
            <h4 className="font-bold text-slate-900 mb-4">Contact Us</h4>
            <p className="text-slate-500 text-sm mb-2">Email: nursegohealthcarecompany@gmail.com</p>
            <p className="text-slate-500 text-sm">WhatsApp: +91 7814012460</p>
          </div>
          <div>
            <h4 className="font-bold text-slate-900 mb-4">Join as a Nurse</h4>
            <p className="text-slate-500 text-sm mb-4">Upload your medical license and ID via our app to start earning.</p>
          </div>
          <div>
            <h4 className="font-bold text-slate-900 mb-4">Legal</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/terms" className="text-slate-500 hover:text-blue-600 transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className="text-slate-500 hover:text-blue-600 transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-12 pt-8 border-t border-slate-100 text-center text-slate-400 text-sm">
          © 2026 NurseGo Healthcare Company. All rights reserved.
        </div>
      </div>
    </footer>
  );
}
