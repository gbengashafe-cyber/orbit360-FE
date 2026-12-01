import jobbermanLogo from '@/Jobberman.jpg';

export default function JobbermanIcon({ className }) {
  return <img src={jobbermanLogo} alt="Jobberman" className={className} style={{ objectFit: 'contain' }} />;
}
