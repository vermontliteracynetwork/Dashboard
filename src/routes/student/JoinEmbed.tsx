// Build Queue 913 (her words: "add this link as an app called "Join" ... that launches this website internally"):
// the Join app opens LearnGamify's Join page inside the dashboard, full screen, the same way Literacy Manipulatives
// opens. If the site ever refuses to show inside another page, the strip at the bottom opens it in its own tab.
const JOIN_URL = 'https://www.learngamify.com/join';

export default function JoinEmbed() {
  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', background: '#ffffff' }}>
      <iframe
        src={JOIN_URL}
        title="Join"
        allow="autoplay; microphone; camera; clipboard-read; clipboard-write; fullscreen"
        allowFullScreen
        style={{ flex: 1, width: '100%', border: 'none' }}
      />
      <a
        href={JOIN_URL}
        target="_blank"
        rel="noopener noreferrer"
        style={{ display: 'block', padding: '12px 16px', minHeight: 44, boxSizing: 'border-box', textAlign: 'center', fontWeight: 700, fontSize: 16, background: '#1e6b3a', color: '#fff', textDecoration: 'none' }}
      >
        Join not showing? Tap here to open it.
      </a>
    </div>
  );
}
