import { useLanguage } from '../features/language/LanguageProvider'

export function PrivacyPage() {
  const { tr } = useLanguage()
  return (
    <section className="section">
      <div className="container" style={{ maxWidth: 800 }}>
        <p className="eyebrow">SisaCare.AI</p>
        <h1>{tr('Notis privasi', 'Privacy notice')}</h1>
        <p>{tr('Dikemas kini pada 1 November 2026. SisaCare.AI ialah projek pelajar untuk aduan sisa komuniti. Ia bukan perkhidmatan perbandaran rasmi.', 'Last updated 1 November 2026. SisaCare.AI is a student project for community waste reporting. It is not an official municipal service.')}</p>

        <h2>{tr('Maklumat yang digunakan', 'Information used by the app')}</h2>
        <p>{tr('Pendaftaran dan log masuk menggunakan nama, alamat e-mel dan butiran pengesahan identiti anda. Log masuk Google membekalkan alamat e-mel yang disahkan dan pengecam akaun Google yang stabil. Aduan sisa boleh mengandungi foto, keterangan, lokasi kejadian yang dipilih dan kemas kini status pentadbir. Aplikasi ini juga menggunakan kuki sesi dan log pelayan asas untuk beroperasi dan melindungi perkhidmatan.', 'Account registration and sign-in use your name, email address, and authentication details. Google sign-in supplies a verified email address and a stable Google account identifier. Waste reports may include your photo, description, selected incident location, and subsequent administrator status updates. The app also uses session cookies and basic server logs to operate and protect the service.')}</p>

        <h2>{tr('Cara maklumat digunakan', 'How it is used')}</h2>
        <p>{tr('Maklumat aduan digunakan untuk membuat dan menjejak aduan sisa serta membolehkan pentadbir yang diberi kuasa menyemaknya. Florence-2 dan Ollama memproses analisis dan draf teks secara setempat pada hos aplikasi. Hasil AI ialah cadangan dan boleh dibetulkan sebelum penghantaran.', 'Your report information is used to create and track a waste report and to let authorized administrators review it. Florence-2 and Ollama process analysis and draft text locally on the application host. AI output is a suggestion and may be corrected before submission.')}</p>

        <h2>{tr('Perkhidmatan yang terlibat', 'Services involved')}</h2>
        <p>{tr('Supabase menyediakan pengesahan akaun. Google menyediakan log masuk serta peta kejadian dan carian tempat pilihan. Cloudflare menyalurkan trafik ke hos aplikasi. Penyedia e-mel boleh menghantar mesej akaun dan status aduan. Perkhidmatan ini memproses maklumat yang diperlukan untuk fungsi masing-masing.', 'Supabase provides account authentication. Google provides sign-in and the optional incident map and place search. Cloudflare carries traffic to the application host. Email providers may deliver account and report status messages. These services process the information needed for their respective functions.')}</p>

        <h2>{tr('Akses dan penyimpanan', 'Access and retention')}</h2>
        <p>{tr('Pengguna yang log masuk boleh melihat aduan mereka sendiri; pentadbir yang diberi kuasa boleh menyemak dan mengurus aduan. Aduan yang dihantar dan sejarah status disimpan untuk penjejakan dan audit. Tempoh pemadaman tetap belum ditetapkan untuk projek ini. Elakkan memasukkan maklumat peribadi orang lain dalam foto atau keterangan.', 'Signed-in users can view their own reports; authorized administrators can review and manage reports. Submitted reports and status history are retained for tracking and audit. A fixed deletion period has not been set for this project. Avoid including private information about other people in photos or descriptions.')}</p>

        <h2>{tr('Pertanyaan', 'Questions')}</h2>
        <p>{tr('Untuk pertanyaan privasi, hubungi pemilik projek melalui alamat sokongan yang dipaparkan pada skrin persetujuan log masuk Google.', 'For privacy questions, contact the project owner using the support address shown on the Google sign-in consent screen.')}</p>
      </div>
    </section>
  )
}
