import Link from 'next/link'

export default function HomePage() {
  return (
    <main style={{ fontFamily: 'system-ui', padding: '2rem', maxWidth: 720 }}>
      <h1>MPCMS Demo</h1>
      <p>
        Multilingual Payload CMS demo with a Lexical rich text field that syncs structure across
        locales (uk, en, de, pl).
      </p>
      <ul>
        <li>
          <Link href="/admin">Open Admin</Link>
        </li>
        <li>Create a Page, edit rich text on Ukrainian, switch locale and verify structure sync.</li>
      </ul>
    </main>
  )
}
