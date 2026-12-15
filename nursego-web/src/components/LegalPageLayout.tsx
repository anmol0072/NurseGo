import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Navbar, Footer } from '../components/SiteChrome';

export interface PolicySection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export function LegalPageLayout({
  title,
  subtitle,
  intro,
  sections,
  closing,
}: {
  title: string;
  subtitle: string;
  intro: string;
  sections: PolicySection[];
  closing: string;
}) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 flex flex-col">
      <Navbar />

      <main className="flex-1 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-sm border border-slate-200 p-8 sm:p-12">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700 mb-6"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mb-2">{title}</h1>
          <p className="text-sm text-slate-500 mb-8">{subtitle}</p>

          <p className="text-slate-700 leading-relaxed mb-8">{intro}</p>

          <div className="space-y-8">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="text-lg font-bold text-slate-900 mb-3">{section.title}</h2>
                {section.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-slate-600 leading-relaxed mb-3 whitespace-pre-line">
                    {p}
                  </p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul className="list-disc pl-6 space-y-1.5 text-slate-600 mb-3">
                    {section.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="mt-10 pt-6 border-t border-slate-200 text-sm font-semibold text-slate-800">
            {closing}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
