import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock3,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '../features/language/LanguageProvider'

const cleanupImage =
  'https://images.unsplash.com/photo-1758599668924-02f56a9aacc2?auto=format&fit=crop&w=1400&q=82'

export function HomePage() {
  const { tr } = useLanguage()
  return (
    <>
      <section className="home-hero">
        <div className="container home-hero__grid">
          <div className="home-hero__content">
            <p className="eyebrow">{tr('Aduan sisa komuniti', 'Community waste reporting')}</p>
            <h1>{tr('Laporkan sisa. Pelihara kawasan kejiranan anda.', 'Report waste. Protect your neighbourhood.')}</h1>
            <p className="home-hero__lead">
              {tr('Sertakan foto dan lokasi yang jelas supaya petugas dapat menilai aduan dan merancang tindakan susulan.',
                'Send clear photos and location details to help staff assess the site and plan a response.')}
            </p>
            <div className="home-hero__actions">
              <Link className="button button--primary" to="/report">
                <Camera size={18} />
                {tr('Lapor sisa', 'Report waste')}
              </Link>
              <Link className="button button--secondary" to="/education">
                {tr('Ketahui cara membuat aduan', 'Learn what to report')}
                <ArrowRight size={17} />
              </Link>
            </div>
            <div className="home-hero__assurance">
              <span>
                <ShieldCheck size={17} /> {tr('Aduan selamat', 'Secure reporting')}
              </span>
              <span>
                <Clock3 size={17} /> {tr('Hanya beberapa minit', 'Takes a few minutes')}
              </span>
            </div>
          </div>

          <figure className="home-hero__visual">
            <img
              src={cleanupImage}
              alt={tr('Sukarelawan mengutip sampah bersama di tepi pantai', 'Volunteers collecting litter together near a shoreline')}
            />
            <figcaption>
              <span className="home-hero__visual-icon">
                <CheckCircle2 size={18} />
              </span>
              <span>
                <strong>{tr('Tindakan komuniti bermula dengan aduan yang jelas', 'Community action starts with a clear report')}</strong>
                {tr('Foto dan lokasi yang tepat membantu petugas menilai keadaan dengan selamat.',
                  'Photos and accurate locations help staff assess the situation safely.')}
              </span>
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{tr('Tindakan yang lebih jelas', 'A clearer response')}</p>
              <h2>{tr('Tiga langkah daripada penemuan kepada tindakan', 'Three steps from sighting to action')}</h2>
            </div>
            <p>
              {tr('Maklumat yang jelas membantu petugas memahami lokasi sebelum tiba.',
                'Clear information helps response staff understand the site before they arrive.')}
            </p>
          </div>
          <div className="process-grid">
            <article className="process-card">
              <span>01</span>
              <div className="process-card__icon">
                <Camera size={21} />
              </div>
              <h3>{tr('Ambil foto lokasi', 'Capture the site')}</h3>
              <p>{tr('Ambil foto yang jelas dari jarak selamat tanpa mengalihkan sisa.', 'Take a clear photo from a safe distance without moving any waste.')}</p>
            </article>
            <article className="process-card">
              <span>02</span>
              <div className="process-card__icon process-card__icon--amber">
                <MapPin size={21} />
              </div>
              <h3>{tr('Sahkan lokasi', 'Confirm the location')}</h3>
              <p>{tr('Berikan alamat atau tanda tempat supaya petugas dapat mencari lokasi.', 'Add an address or landmark so staff can find the site.')}</p>
            </article>
            <article className="process-card">
              <span>03</span>
              <div className="process-card__icon process-card__icon--blue">
                <CheckCircle2 size={21} />
              </div>
              <h3>{tr('Jejaki tindakan', 'Track the response')}</h3>
              <p>{tr('Simpan nombor rujukan untuk menyemak perkembangan aduan.', 'Keep your reference number to check progress after submission.')}</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section section--muted">
        <div className="container action-band">
          <div>
            <p className="eyebrow">{tr('Tidak pasti tentang sisa itu?', 'Not sure what you found?')}</p>
            <h2>{tr('Kenali sisa sebelum mendekatinya.', 'Identify waste before you approach it.')}</h2>
            <p>
              {tr('Ketahui kategori umum dan bila bahan yang tidak diketahui perlu diserahkan kepada petugas terlatih.',
                'Learn the common categories and when unknown materials should be left for trained personnel.')}
            </p>
          </div>
          <Link className="button button--secondary" to="/education">
            {tr('Buka panduan sisa', 'Open waste guide')}
            <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </>
  )
}
